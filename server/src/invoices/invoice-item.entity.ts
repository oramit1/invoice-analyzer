import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { numericTransformer } from '../numeric.transformer.js';
import { OrderItem } from '../orders/order-item.entity.js';
import { Invoice } from './invoice.entity.js';

@Entity('invoice_items')
export class InvoiceItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  invoiceId: number;

  @ManyToOne(() => Invoice, (invoice) => invoice.items, { nullable: false })
  invoice: Relation<Invoice>;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'numeric', transformer: numericTransformer })
  quantity: number;

  /** The charged price. */
  @Column({ type: 'int' })
  unitPriceAgorot: number;

  @Column({ type: 'int', nullable: true })
  orderItemId: number | null;

  @ManyToOne(() => OrderItem)
  orderItem: Relation<OrderItem> | null;
}
