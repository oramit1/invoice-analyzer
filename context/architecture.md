# Architecture: Invoice Check

## Problem
A hotel chain pays thousands of supplier invoices a month without checking them. They pay twice for the same invoice, and pay more than agreed. The system compares each invoice to its order **before payment** and shows which ones must not be paid, and why.

**Main rule:** an invoice is `OK` only if every check passed. Any doubt or failure is `BLOCKED` and goes to a person.

**Who decides what:** Gemini reads the invoice and returns fields. The code compares, finds duplicates and decides. Gemini never decides whether to pay.

## In the demo
- Orders seeded in advance
- Upload an invoice (PDF or text file), extract, check, save
- One screen: blocked invoices first, with the reason, and a human decision
- Mark an invoice as paid

## Out of the demo
Login, real purchasing system, mailbox connection, sending money, several invoices that together exceed one order, comparing the invoice total to the sum of its lines (the total may include VAT).

## Stack
NestJS + TypeORM, PostgreSQL in Docker, Angular, Gemini (model name and key from env).

## Data model

**orders:** `id`, `orderNumber` (unique), `supplierName`, `branch`, `createdAt`

**order_items:** `id`, `orderId`, `name`, `quantity`, `unitPriceAgorot` (agreed price)

**invoices**

| Field | Notes |
|---|---|
| `id`, `fileName`, `createdAt` | |
| `supplierName`, `invoiceNumber`, `orderNumber`, `invoiceDate`, `totalAgorot` | Read from the file, all nullable |
| `orderId` | nullable, the matched order |
| `duplicateOfId` | nullable, the earlier invoice |
| `status` | `OK` or `BLOCKED`. Set by the system. Default `BLOCKED` |
| `issues` | jsonb list of `{ code, message }` |
| `decision` | nullable: `APPROVED` or `REJECTED`. Set by a person. Not null = handled |
| `decidedAt`, `paidAt` | nullable |

**invoice_items:** `id`, `invoiceId`, `name`, `quantity`, `unitPriceAgorot` (charged price), `orderItemId` (nullable)

`status` never changes because of a human decision, so we always know what the system said and what the person chose.

Money is stored as whole agorot. Quantity is `numeric`: PostgreSQL returns it as a string, so convert it to a number.

## API

| Endpoint | Purpose |
|---|---|
| `POST /invoices` | Multipart upload of one file. Returns the checked invoice |
| `GET /invoices?status=&handled=` | List. Unhandled blocked first, then newest |
| `GET /invoices/:id` | Invoice with items, matched order and items, and the duplicate |
| `PATCH /invoices/:id` | `{ decision?, paid? }`. Paying needs `status=OK` or `decision=APPROVED`, and not `REJECTED`. Otherwise 409 |

## Flow of `POST /invoices`
1. Save the invoice as `BLOCKED` with the issue `NOT_CHECKED`.
2. Extract with the `InvoiceExtractor` interface (`fake` or `gemini`, from env). Validate with `zod`. 20 second timeout, one retry.
3. Find the order by `orderNumber`, and earlier invoices from the same supplier.
4. Match items: first by exact name after trimming. For the rest, one Gemini call with only the names from this order, returning pairs or null. The code drops any name that is not in the order.
5. Run `check.ts`, a pure function with all the rules.
6. Save items, issues and status.

## Checks
Collect all issues, do not stop at the first one.

| Code | When |
|---|---|
| `EXTRACTION_FAILED` | Unreadable file, model failure, or no items found. No other checks run |
| `DUPLICATE` | Same supplier and same invoice number as an earlier invoice. Say if the earlier one was already paid |
| `POSSIBLE_DUPLICATE` | Invoice number missing on one of the two, and same supplier, order and total |
| `NO_ORDER` | Order number is missing or not found |
| `SUPPLIER_MISMATCH` | The order belongs to another supplier |
| `PRICE_TOO_HIGH` | Charged unit price above the agreed price |
| `QUANTITY_TOO_HIGH` | Charged quantity above the ordered quantity |
| `ITEM_NOT_IN_ORDER` | No matching item in the order |

No issues → `OK`. Lower price or quantity is fine.

Two weekly invoices with the same items and total but **different invoice numbers** are not duplicates.

Messages are in Hebrew and include the numbers: "עגבניות: סוכם 6 ₪, נגבה 7.5 ₪. חיוב עודף: 150 ₪".

**Assumption:** unit prices are compared before VAT. The prompt asks for prices before VAT.

## Sample invoices (Hebrew, each in a different layout)

| # | Invoice | Expected |
|---|---|---|
| 1 | 100 kg tomatoes at 6 ILS, valid order | `OK` |
| 2 | Same, but at 7.5 ILS, another order and invoice number | `PRICE_TOO_HIGH`, 150 ILS over |
| 3 | Invoice 1 again, different layout | `DUPLICATE` |
| 4 | Next week's delivery: same items and total, new order and invoice number | `OK` |
| 5 | No order number | `NO_ORDER` |
| 6 | 120 kg charged, 100 ordered | `QUANTITY_TOO_HIGH` |
| 7 | "עגב' מובחרות סוג א" where the order says "עגבניות" | `OK` |
| 8 | Unreadable text | `EXTRACTION_FAILED` |

Text files for all, plus 1 and 2 as real PDFs (print to PDF from the browser). The fake extractor and fake item matching return fixed results by file name.

## Screen
Angular, right-to-left, plain CSS, clean and clear.
- **List:** supplier, branch, total, main reason, handled or not. Opens on blocked and unhandled
- **Details:** reasons at the top, then a table comparing order to invoice, with differences highlighted
- **Actions:** approve anyway, reject, mark as paid
- Upload button, loading and error states
