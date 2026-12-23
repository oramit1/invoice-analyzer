import { DataSource } from 'typeorm';
import { databaseOptions } from './database.js';
import { Order } from './orders/order.entity.js';

const SUPPLIER = 'משק ירוק בע"מ';

const orders = [
  { orderNumber: 'PO-1001', branch: 'תל אביב' }, // samples 1 and 3
  { orderNumber: 'PO-1002', branch: 'ירושלים' }, // sample 2
  { orderNumber: 'PO-1003', branch: 'תל אביב' }, // sample 4
  { orderNumber: 'PO-1004', branch: 'אילת' }, // sample 6
  { orderNumber: 'PO-1005', branch: 'חיפה' }, // sample 7
];

const dataSource = await new DataSource(databaseOptions).initialize();
const repository = dataSource.getRepository(Order);

// Orders that already exist are kept, so the script can run again.
for (const order of orders) {
  if (await repository.existsBy({ orderNumber: order.orderNumber })) continue;
  await repository.save(
    repository.create({
      ...order,
      supplierName: SUPPLIER,
      items: [{ name: 'עגבניות', quantity: 100, unitPriceAgorot: 600 }],
    }),
  );
}

console.log(`Orders in the database: ${await repository.count()}`);
await dataSource.destroy();
