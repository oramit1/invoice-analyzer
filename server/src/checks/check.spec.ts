import {
  check,
  type CheckInput,
  type CheckedInvoice,
  type EarlierInvoice,
} from './check.js';

const invoice: CheckedInvoice = {
  supplierName: 'משק ירוק',
  invoiceNumber: '0501',
  orderNumber: 'PO-1001',
  totalAgorot: 60_000,
  items: [{ name: 'עגבניות', quantity: 100, unitPriceAgorot: 600 }],
};

const earlier: EarlierInvoice = {
  id: 7,
  supplierName: 'משק ירוק',
  invoiceNumber: '0501',
  orderNumber: 'PO-1001',
  totalAgorot: 60_000,
  paidAt: null,
};

const valid: CheckInput = {
  invoice,
  order: {
    supplierName: 'משק ירוק',
    items: [{ id: 1, name: 'עגבניות', quantity: 100, unitPriceAgorot: 600 }],
  },
  itemMatches: [1],
  earlierInvoices: [],
};

const withItem = (quantity: number, unitPriceAgorot: number): CheckInput => ({
  ...valid,
  invoice: {
    ...invoice,
    items: [{ name: 'עגבניות', quantity, unitPriceAgorot }],
  },
});

const codes = (input: CheckInput) =>
  check(input).issues.map(({ code }) => code);

describe('check', () => {
  it('1. is OK when everything matches', () => {
    expect(check(valid)).toEqual({
      status: 'OK',
      issues: [],
      duplicateOfId: null,
    });
  });

  it('2. blocks a price above the agreed price', () => {
    expect(check(withItem(100, 750))).toEqual({
      status: 'BLOCKED',
      issues: [
        {
          code: 'PRICE_TOO_HIGH',
          message: 'עגבניות: סוכם 6 ₪, נגבה 7.5 ₪. חיוב עודף: 150 ₪',
        },
      ],
      duplicateOfId: null,
    });
  });

  it('3. blocks a quantity above the ordered quantity', () => {
    const result = check(withItem(120, 600));
    expect(result.status).toBe('BLOCKED');
    expect(result.issues).toEqual([
      {
        code: 'QUANTITY_TOO_HIGH',
        message: 'עגבניות: הוזמנו 100, חויבו 120. חיוב עודף: 120 ₪',
      },
    ]);
  });

  it('4. blocks the same supplier and invoice number, and says if it was paid', () => {
    const unpaid = check({ ...valid, earlierInvoices: [earlier] });
    expect(unpaid.status).toBe('BLOCKED');
    expect(unpaid.issues.map(({ code }) => code)).toEqual(['DUPLICATE']);
    expect(unpaid.issues[0].message).toContain('טרם שולמה');
    expect(unpaid.duplicateOfId).toBe(7);

    const paid = check({
      ...valid,
      earlierInvoices: [earlier, { ...earlier, id: 8, paidAt: new Date(0) }],
    });
    expect(paid.issues[0].message).toContain('כבר שולמה');
    expect(paid.duplicateOfId).toBe(8);
  });

  it('5. is OK for the same items and total with a different invoice number', () => {
    const result = check({
      ...valid,
      earlierInvoices: [{ ...earlier, invoiceNumber: '501' }],
    });
    expect(result.status).toBe('OK');
  });

  it('6. blocks an invoice without an order', () => {
    const result = check({ ...valid, order: null, itemMatches: [null] });
    expect(result.status).toBe('BLOCKED');
    expect(result.issues.map(({ code }) => code)).toEqual(['NO_ORDER']);
  });

  it('7. returns both problems when there are two', () => {
    expect(codes(withItem(120, 750))).toEqual([
      'PRICE_TOO_HIGH',
      'QUANTITY_TOO_HIGH',
    ]);
  });

  it('8. adds up the quantity when an item is split over several lines', () => {
    const line = { name: 'עגבניות', quantity: 60, unitPriceAgorot: 600 };
    expect(
      codes({
        ...valid,
        invoice: { ...invoice, items: [line, line] },
        itemMatches: [1, 1],
      }),
    ).toEqual(['QUANTITY_TOO_HIGH']);
  });
});
