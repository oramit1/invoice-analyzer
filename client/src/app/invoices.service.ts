import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';
import { Observable } from 'rxjs';

export type InvoiceDecision = 'APPROVED' | 'REJECTED';
export type InvoiceView = 'todo' | 'ok' | 'all';

export interface OrderItem {
  id: number;
  name: string;
  quantity: number;
  unitPriceAgorot: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  supplierName: string;
  branch: string;
}

export interface InvoiceItem extends OrderItem {
  orderItemId: number | null;
}

export interface Invoice {
  id: number;
  fileName: string;
  supplierName: string | null;
  invoiceNumber: string | null;
  orderNumber: string | null;
  invoiceDate: string | null;
  totalAgorot: number | null;
  status: 'OK' | 'BLOCKED';
  issues: { code: string; message: string }[];
  decision: InvoiceDecision | null;
  decidedAt: string | null;
  paidAt: string | null;
  order: Order | null;
}

export interface InvoiceWithItems extends Invoice {
  items: InvoiceItem[];
  order: (Order & { items: OrderItem[] }) | null;
  duplicateOf: Invoice | null;
}

const URL = '/api/invoices';

const FILTERS: Record<InvoiceView, Record<string, string>> = {
  todo: { status: 'BLOCKED', handled: 'false' },
  ok: { status: 'OK' },
  all: {},
};

@Injectable({ providedIn: 'root' })
export class InvoicesService {
  private readonly http = inject(HttpClient);

  /** Loads again when the view changes. */
  list(view: Signal<InvoiceView>) {
    return httpResource<Invoice[]>(() => ({ url: URL, params: FILTERS[view()] }));
  }

  /** Loads again when the id changes. */
  get(id: Signal<string>) {
    return httpResource<InvoiceWithItems>(() => `${URL}/${id()}`);
  }

  upload(file: File): Observable<InvoiceWithItems> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<InvoiceWithItems>(URL, body);
  }

  update(
    id: number,
    change: { decision: InvoiceDecision } | { paid: true },
  ): Observable<InvoiceWithItems> {
    return this.http.patch<InvoiceWithItems>(`${URL}/${id}`, change);
  }
}

export function errorMessage(error: unknown): string {
  switch (error instanceof HttpErrorResponse ? error.status : 0) {
    case 400:
      return 'אפשר להעלות רק קובץ PDF או קובץ טקסט, עד 5MB.';
    case 404:
      return 'החשבונית לא נמצאה.';
    case 409:
      return 'הפעולה לא אפשרית במצב הנוכחי של החשבונית. רעננו את הדף ונסו שוב.';
    default:
      return 'השרת לא זמין כרגע. נסו שוב בעוד רגע.';
  }
}
