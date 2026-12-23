import type {
  Issue,
  InvoiceStatus,
  IssueCode,
} from '../invoices/invoice.entity.js';

export interface CheckedItem {
  name: string;
  quantity: number;
  unitPriceAgorot: number;
}

export interface CheckedInvoice {
  supplierName: string | null;
  invoiceNumber: string | null;
  orderNumber: string | null;
  totalAgorot: number | null;
  items: CheckedItem[];
}

export interface CheckedOrder {
  supplierName: string;
  items: (CheckedItem & { id: number })[];
}

export interface EarlierInvoice {
  id: number;
  supplierName: string | null;
  invoiceNumber: string | null;
  orderNumber: string | null;
  totalAgorot: number | null;
  paidAt: Date | null;
}

export interface CheckInput {
  /** Null when the extraction failed. */
  invoice: CheckedInvoice | null;
  order: CheckedOrder | null;
  /** The order item id for each invoice item, in the same order. */
  itemMatches: (number | null)[];
  earlierInvoices: EarlierInvoice[];
}

export interface CheckResult {
  status: InvoiceStatus;
  issues: Issue[];
  duplicateOfId: number | null;
}

/** All the business rules. An invoice is OK only when there are no issues. */
export function check(input: CheckInput): CheckResult {
  const { invoice, order, itemMatches, earlierInvoices } = input;

  if (!invoice || invoice.items.length === 0) {
    return {
      status: 'BLOCKED',
      issues: [
        issue(
          'EXTRACTION_FAILED',
          'לא ניתן לקרוא את החשבונית. נדרשת בדיקה ידנית',
        ),
      ],
      duplicateOfId: null,
    };
  }

  const duplicate = findDuplicate(invoice, earlierInvoices);
  const issues = [
    ...(duplicate ? [duplicate.issue] : []),
    ...(order
      ? [
          ...checkSupplier(invoice, order),
          ...checkItems(invoice.items, order, itemMatches),
        ]
      : [missingOrder(invoice)]),
  ];

  return {
    status: issues.length === 0 ? 'OK' : 'BLOCKED',
    issues,
    duplicateOfId: duplicate?.id ?? null,
  };
}

function findDuplicate(
  invoice: CheckedInvoice,
  earlierInvoices: EarlierInvoice[],
): { id: number; issue: Issue } | null {
  const supplier = clean(invoice.supplierName);
  if (!supplier) return null;

  // Paid invoices first, so the message always says when money already went out.
  const candidates = earlierInvoices
    .filter((earlier) => clean(earlier.supplierName) === supplier)
    .sort((a, b) => Number(b.paidAt !== null) - Number(a.paidAt !== null));

  const number = clean(invoice.invoiceNumber);
  const exact = candidates.find(
    (earlier) => number !== null && clean(earlier.invoiceNumber) === number,
  );
  if (exact) {
    const paid = exact.paidAt ? 'וכבר שולמה' : 'וטרם שולמה';
    return {
      id: exact.id,
      issue: issue(
        'DUPLICATE',
        `חשבונית כפולה: חשבונית ${number} מאותו ספק כבר התקבלה ${paid}`,
      ),
    };
  }

  const possible = candidates.find(
    (earlier) =>
      (number === null || clean(earlier.invoiceNumber) === null) &&
      clean(earlier.orderNumber) === clean(invoice.orderNumber) &&
      earlier.totalAgorot === invoice.totalAgorot,
  );
  if (possible) {
    const paid = possible.paidAt ? ' והיא כבר שולמה' : '';
    return {
      id: possible.id,
      issue: issue(
        'POSSIBLE_DUPLICATE',
        `ייתכן שזו חשבונית כפולה: התקבלה חשבונית מאותו ספק, לאותה הזמנה ובאותו סכום${paid}. באחת מהן חסר מספר חשבונית`,
      ),
    };
  }

  return null;
}

function missingOrder(invoice: CheckedInvoice): Issue {
  const orderNumber = clean(invoice.orderNumber);
  return issue(
    'NO_ORDER',
    orderNumber
      ? `הזמנה ${orderNumber} לא נמצאה במערכת`
      : 'לא מופיע מספר הזמנה בחשבונית',
  );
}

function checkSupplier(invoice: CheckedInvoice, order: CheckedOrder): Issue[] {
  const supplier = clean(invoice.supplierName);
  if (supplier === clean(order.supplierName)) return [];
  return [
    issue(
      'SUPPLIER_MISMATCH',
      `ההזמנה שייכת לספק ${order.supplierName}, ובחשבונית מופיע ${supplier ?? 'ספק לא ידוע'}`,
    ),
  ];
}

function checkItems(
  items: CheckedItem[],
  order: CheckedOrder,
  itemMatches: (number | null)[],
): Issue[] {
  const issues: Issue[] = [];
  const chargedQuantities = new Map<number, number>();

  items.forEach((item, index) => {
    const ordered = order.items.find(({ id }) => id === itemMatches[index]);
    if (!ordered) {
      issues.push(
        issue('ITEM_NOT_IN_ORDER', `${item.name}: הפריט לא מופיע בהזמנה`),
      );
      return;
    }

    chargedQuantities.set(
      ordered.id,
      (chargedQuantities.get(ordered.id) ?? 0) + item.quantity,
    );

    const excess = item.unitPriceAgorot - ordered.unitPriceAgorot;
    if (excess > 0) {
      issues.push(
        issue(
          'PRICE_TOO_HIGH',
          `${ordered.name}: סוכם ${shekels(ordered.unitPriceAgorot)}, נגבה ${shekels(item.unitPriceAgorot)}. חיוב עודף: ${shekels(excess * item.quantity)}`,
        ),
      );
    }
  });

  // Compared per order item, so splitting it over several lines hides nothing.
  for (const ordered of order.items) {
    const charged = roundQuantity(chargedQuantities.get(ordered.id) ?? 0);
    const excess = roundQuantity(charged - ordered.quantity);
    if (excess > 0) {
      issues.push(
        issue(
          'QUANTITY_TOO_HIGH',
          `${ordered.name}: הוזמנו ${ordered.quantity}, חויבו ${charged}. חיוב עודף: ${shekels(excess * ordered.unitPriceAgorot)}`,
        ),
      );
    }
  }

  return issues;
}

function issue(code: IssueCode, message: string): Issue {
  return { code, message };
}

function clean(value: string | null): string | null {
  return value?.trim() || null;
}

/** Removes floating point noise, such as 0.1 + 0.2. */
function roundQuantity(quantity: number): number {
  return Math.round(quantity * 1000) / 1000;
}

function shekels(agorot: number): string {
  return `${(Math.round(agorot) / 100).toLocaleString('en-US')} ₪`;
}
