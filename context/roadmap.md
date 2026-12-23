# Roadmap: 35 minutes

| Clock | Step | Result |
|---|---|---|
| 13:28-13:33 | 1 Skeleton | Everything runs |
| 13:33-13:45 | 2 Server flow | An invoice gets a status and a reason |
| 13:45-13:55 | 3 Screen | Full demo with the fake extractor |
| 13:55-13:59 | 4 Gemini | Real extraction |
| 13:59-14:03 | 5 Demo | Ready to present |

Commit after every step. If you start late, shift the times and keep the order.

## 1 Skeleton
- [x] NestJS, Angular, PostgreSQL in Docker on a free port, `.env.example`, `.gitignore`
- [x] All 4 entities, seeded orders that fit the samples

**Done when:** the server connects and the orders are in the database.

## 2 Server flow
- [ ] `check.ts` and its 7 tests. **Show it to the user before continuing**
- [ ] Extractor interface, fake extractor, 8 sample text files
- [ ] The 4 endpoints

**Done when:** all 8 samples, uploaded in order, match the table in `architecture.md`, and paying a blocked invoice returns 409.

## 3 Screen
- [ ] List, opens on blocked and unhandled
- [ ] Details: reasons, then order against invoice with differences highlighted
- [ ] Approve, reject, mark as paid, upload

**Done when:** sample 2 is uploaded from the screen, shows 150 ILS over, and a decision survives a refresh. Function first, styling last.

## 4 Gemini
- [ ] Extraction from text and PDF
- [ ] Matching item names that are not identical

**Done when:** samples 2 and 7 work with the real model, and a wrong key gives `EXTRACTION_FAILED`.

## 5 Demo
- [ ] Clean data, one practice run

1. The problem in one sentence
2. Upload invoice 1 → OK, mark as paid
3. Upload invoice 2 → blocked, 150 ILS over, reject
4. Upload invoice 3 → blocked, this invoice was already paid
5. Upload invoice 4 → OK, same amounts but a new invoice number
6. What is out of scope and what comes next

## If behind schedule
Cut in this order: PDF files, item name matching, Gemini. **Never cut:** the reasons, the human decision, the practice run.
Without a working screen at 13:55, skip step 4.
