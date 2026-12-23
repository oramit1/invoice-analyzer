import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Order } from '../orders/order.entity.js';
import { InvoiceItem } from './invoice-item.entity.js';

export type InvoiceStatus = 'OK' | 'BLOCKED';
export type InvoiceDecision = 'APPROVED' | 'REJECTED';
export type IssueCode =
  | 'NOT_CHECKED'
  | 'EXTRACTION_FAILED'
  | 'DUPLICATE'
  | 'POSSIBLE_DUPLICATE'
  | 'NO_ORDER'
  | 'SUPPLIER_MISMATCH'
  | 'PRICE_TOO_HIGH'
  | 'QUANTITY_TOO_HIGH'
  | 'ITEM_NOT_IN_ORDER';

export interface Issue {
  code: IssueCode;
  message: string;
}

@Entity('invoices')
export class Invoice {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  fileName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'text', nullable: true })
  supplierName: string | null;

  @Column({ type: 'text', nullable: true })
  invoiceNumber: string | null;

  @Column({ type: 'text', nullable: true })
  orderNumber: string | null;

  @Column({ type: 'date', nullable: true })
  invoiceDate: string | null;

  @Column({ type: 'int', nullable: true })
  totalAgorot: number | null;

  @Column({ type: 'int', nullable: true })
  orderId: number | null;

  @ManyToOne(() => Order)
  order: Relation<Order> | null;

  @Column({ type: 'int', nullable: true })
  duplicateOfId: number | null;

  @ManyToOne(() => Invoice)
  duplicateOf: Relation<Invoice> | null;

  /** Set by the system only. A human decision never changes it. */
  @Column({ type: 'text', default: 'BLOCKED' })
  status: InvoiceStatus;

  @Column({ type: 'jsonb', default: [] })
  issues: Issue[];

  /** Set by a person. Not null means handled. */
  @Column({ type: 'text', nullable: true })
  decision: InvoiceDecision | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @OneToMany(() => InvoiceItem, (item) => item.invoice)
  items: Relation<InvoiceItem[]>;
}
