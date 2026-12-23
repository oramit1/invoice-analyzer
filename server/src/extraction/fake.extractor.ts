import { parse } from 'node:path';
import type {
  extractedInvoiceSchema,
  InvoiceExtractor,
  InvoiceFile,
  NamePair,
} from './extractor.js';
import type { z } from 'zod';

type RawInvoice = z.input<typeof extractedInvoiceSchema>;

const tomatoes = (quantity: number, unitPrice: number) => [
  { name: 'עגבניות', quantity, unitPrice },
];

const first: RawInvoice = {
  supplierName: 'משק ירוק בע"מ',
  invoiceNumber: '0501',
  orderNumber: 'PO-1001',
  invoiceDate: '2026-12-01',
  total: 600,
  items: tomatoes(100, 6),
};

/** Fixed results by file name, for the files in samples/. */
const invoices: Record<string, RawInvoice> = {
  'invoice-1': first,
  'invoice-2': {
    ...first,
    invoiceNumber: '0502',
    orderNumber: 'PO-1002',
    invoiceDate: '2026-12-02',
    total: 750,
    items: tomatoes(100, 7.5),
  },
  'invoice-3': first,
  'invoice-4': {
    ...first,
    invoiceNumber: '0508',
    orderNumber: 'PO-1003',
    invoiceDate: '2026-12-08',
  },
  'invoice-5': {
    ...first,
    invoiceNumber: '0509',
    orderNumber: null,
    invoiceDate: '2026-12-09',
  },
  'invoice-6': {
    ...first,
    invoiceNumber: '0510',
    orderNumber: 'PO-1004',
    invoiceDate: '2026-12-10',
    total: 720,
    items: tomatoes(120, 6),
  },
  'invoice-7': {
    ...first,
    invoiceNumber: '0511',
    orderNumber: 'PO-1005',
    invoiceDate: '2026-12-11',
    items: [{ name: "עגב' מובחרות סוג א", quantity: 100, unitPrice: 6 }],
  },
};

const names: Record<string, NamePair[]> = {
  'invoice-7': [{ invoiceName: "עגב' מובחרות סוג א", orderName: 'עגבניות' }],
};

export class FakeExtractor implements InvoiceExtractor {
  async extract(file: InvoiceFile): Promise<unknown> {
    const invoice = invoices[parse(file.name).name];
    if (!invoice) throw new Error('The fake extractor cannot read this file');
    return invoice;
  }

  async matchNames(file: InvoiceFile): Promise<unknown> {
    return names[parse(file.name).name] ?? [];
  }
}
