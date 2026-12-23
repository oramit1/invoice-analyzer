import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { invoiceState } from '../invoice-state';
import { errorMessage, InvoicesService, InvoiceView } from '../invoices.service';
import { ShekelsPipe } from '../shekels.pipe';

@Component({
  imports: [RouterLink, ShekelsPipe],
  selector: 'app-invoice-list',
  styleUrl: './invoice-list.css',
  templateUrl: './invoice-list.html',
})
export class InvoiceList {
  private readonly router = inject(Router);

  /** From the address bar, so refresh and back keep the chosen view. */
  readonly view = input<string>();

  protected readonly views: { id: InvoiceView; label: string; empty: string }[] = [
    { id: 'todo', label: 'ממתינות להחלטה', empty: 'אין חשבוניות שממתינות להחלטה.' },
    { id: 'ok', label: 'תקינות', empty: 'עדיין אין חשבוניות תקינות.' },
    { id: 'all', label: 'כל החשבוניות', empty: 'עדיין לא הועלו חשבוניות.' },
  ];
  protected readonly current = computed(
    () => this.views.find(({ id }) => id === this.view()) ?? this.views[0],
  );
  protected readonly invoices = inject(InvoicesService).list(computed(() => this.current().id));

  protected readonly state = invoiceState;
  protected readonly errorMessage = errorMessage;

  /** The whole row is clickable. The link inside handles its own clicks. */
  protected open(id: number, event: MouseEvent): void {
    if ((event.target as Element).closest('a')) return;
    void this.router.navigate(['/invoices', id]);
  }
}
