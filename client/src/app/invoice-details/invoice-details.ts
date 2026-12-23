import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { invoiceState } from '../invoice-state';
import {
  errorMessage,
  InvoiceDecision,
  InvoicesService,
  InvoiceWithItems,
} from '../invoices.service';
import { ShekelsPipe } from '../shekels.pipe';

type Difference = 'over' | 'under' | null;

@Component({
  imports: [DatePipe, RouterLink, ShekelsPipe],
  selector: 'app-invoice-details',
  styleUrl: './invoice-details.css',
  templateUrl: './invoice-details.html',
})
export class InvoiceDetails {
  readonly id = input.required<string>();

  private readonly api = inject(InvoicesService);
  protected readonly invoice = this.api.get(this.id);
  protected readonly rows = computed(() =>
    this.invoice.hasValue() ? compareItems(this.invoice.value()) : [],
  );

  protected readonly saving = signal(false);
  /** Cleared when another invoice opens. */
  protected readonly saveError = linkedSignal<string, string | null>({
    source: this.id,
    computation: () => null,
  });

  protected readonly state = invoiceState;
  protected readonly errorMessage = errorMessage;

  protected canPay({ status, decision }: InvoiceWithItems): boolean {
    return decision === 'APPROVED' || (status === 'OK' && decision === null);
  }

  protected decide(id: number, decision: InvoiceDecision) {
    this.save(id, { decision });
  }

  protected pay(id: number) {
    // Paying replaces the approve button and cannot be undone, so a double click must not pay.
    if (confirm('לסמן את החשבונית כשולמה? אי אפשר לבטל את הסימון.')) {
      this.save(id, { paid: true });
    }
  }

  private save(id: number, change: { decision: InvoiceDecision } | { paid: true }) {
    this.saving.set(true);
    this.saveError.set(null);
    this.api.update(id, change).subscribe({
      next: (invoice) => {
        this.saving.set(false);
        // Another invoice may have opened while this one was saving.
        if (this.id() === String(id)) this.invoice.set(invoice);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        if (this.id() === String(id)) this.saveError.set(errorMessage(error));
      },
    });
  }
}

/** Order next to invoice, for display only. The reasons come from the server. */
function compareItems({ items, order }: InvoiceWithItems) {
  const charged = items.map((item) => {
    const ordered = order?.items.find(({ id }) => id === item.orderItemId) ?? null;
    // An item can be split over several lines, so the quantity is compared together.
    const quantity = items
      .filter(({ orderItemId }) => ordered && orderItemId === ordered.id)
      .reduce((sum, line) => sum + line.quantity, 0);
    return {
      name: item.name,
      ordered,
      item,
      quantityDifference: ordered && difference(quantity, ordered.quantity),
      priceDifference: ordered && difference(item.unitPriceAgorot, ordered.unitPriceAgorot),
    };
  });
  const notCharged = (order?.items ?? [])
    .filter(({ id }) => !items.some(({ orderItemId }) => orderItemId === id))
    .map((ordered) => ({
      name: ordered.name,
      ordered,
      item: null,
      quantityDifference: null,
      priceDifference: null,
    }));
  return [...charged, ...notCharged];
}

function difference(charged: number, ordered: number): Difference {
  const excess = Math.round((charged - ordered) * 1000);
  if (excess === 0) return null;
  return excess > 0 ? 'over' : 'under';
}
