import { Invoice } from './invoices.service';

export interface InvoiceState {
  label: string;
  /** One sentence for the details screen. */
  headline: string;
  tone: 'blocked' | 'ok' | 'closed';
}

/** The words and color for an invoice. The server already decided the rest. */
export function invoiceState({ status, decision, paidAt }: Invoice): InvoiceState {
  if (paidAt) {
    return { label: 'שולמה', headline: 'החשבונית שולמה', tone: 'closed' };
  }
  if (decision === 'REJECTED') {
    return { label: 'נדחתה', headline: 'החשבונית נדחתה ולא תשולם', tone: 'closed' };
  }
  if (decision === 'APPROVED') {
    return { label: 'אושרה', headline: 'החשבונית אושרה לתשלום', tone: 'ok' };
  }
  return status === 'OK'
    ? { label: 'תקינה', headline: 'החשבונית תקינה ואפשר לשלם', tone: 'ok' }
    : { label: 'ממתינה להחלטה', headline: 'לא לשלם לפני בדיקה', tone: 'blocked' };
}
