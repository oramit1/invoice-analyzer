import type { DataSourceOptions } from 'typeorm';
import { InvoiceItem } from './invoices/invoice-item.entity.js';
import { Invoice } from './invoices/invoice.entity.js';
import { OrderItem } from './orders/order-item.entity.js';
import { Order } from './orders/order.entity.js';

// The .env file sits in the project root, and npm scripts run from server/.
process.loadEnvFile('../.env');

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is missing. Copy .env.example to .env');
}

export const databaseOptions: DataSourceOptions = {
  type: 'postgres',
  url,
  entities: [Order, OrderItem, Invoice, InvoiceItem],
  // For the demo only: creates the tables from the entities.
  synchronize: true,
};
