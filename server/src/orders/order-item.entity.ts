import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { numericTransformer } from '../numeric.transformer.js';
import { Order } from './order.entity.js';

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  orderId: number;

  @ManyToOne(() => Order, (order) => order.items, { nullable: false })
  order: Relation<Order>;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'numeric', transformer: numericTransformer })
  quantity: number;

  /** The agreed price. */
  @Column({ type: 'int' })
  unitPriceAgorot: number;
}
