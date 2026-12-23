import { z } from 'zod';

export interface InvoiceFile {
  name: string;
  mimeType: string;
  content: Buffer;
}

/** A name from the invoice, and the order item name it refers to. */
export interface NamePair {
  invoiceName: string;
  orderName: string | null;
}

/** Reads. Never decides if an invoice is valid. */
export interface InvoiceExtractor {
  /** The result is untrusted: parse it with `extractedInvoiceSchema`. */
  extract(file: InvoiceFile, signal: AbortSignal): Promise<unknown>;
  /** The result is untrusted: parse it with `namePairsSchema`. */
  matchNames(
    file: InvoiceFile,
    invoiceNames: string[],
    orderNames: string[],
    signal: AbortSignal,
  ): Promise<unknown>;
}

export const INVOICE_EXTRACTOR = Symbol('INVOICE_EXTRACTOR');

const MAX_AGOROT = 2_147_483_647; // PostgreSQL int

const text = z
  .string()
  .nullable()
  .transform((value) => value?.trim() || null);

/** The file shows shekels. This is the only place that converts to agorot. */
const agorot = z
  .number()
  .nonnegative()
  .transform((shekels) => Math.round(shekels * 100))
  .pipe(z.number().max(MAX_AGOROT));

export const extractedInvoiceSchema = z
  .object({
    supplierName: text,
    invoiceNumber: text,
    orderNumber: text,
    invoiceDate: z.iso.date().nullable(),
    total: agorot.nullable(),
    items: z.array(
      z
        .object({
          name: z.string().trim().min(1),
          quantity: z.number().positive(),
          unitPrice: agorot,
        })
        .transform(({ unitPrice, ...item }) => ({
          ...item,
          unitPriceAgorot: unitPrice,
        })),
    ),
  })
  .transform(({ total, ...invoice }) => ({ ...invoice, totalAgorot: total }));

export type ExtractedInvoice = z.output<typeof extractedInvoiceSchema>;

export const namePairsSchema = z.array(
  z.object({ invoiceName: z.string(), orderName: z.string().nullable() }),
) satisfies z.ZodType<NamePair[]>;
