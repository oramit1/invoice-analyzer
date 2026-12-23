import { Routes } from '@angular/router';
import { InvoiceDetails } from './invoice-details/invoice-details';
import { InvoiceList } from './invoice-list/invoice-list';

export const routes: Routes = [
  { path: '', component: InvoiceList },
  { path: 'invoices/:id', component: InvoiceDetails },
  { path: '**', redirectTo: '' },
];
