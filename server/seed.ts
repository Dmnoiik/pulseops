import { DB_PATH, resetDb } from './store.ts';

const db = resetDb();
console.log(
  `Seeded PulseOps database at ${DB_PATH} (${db.users.length} users, ${db.orders.length} orders, ${db.invoices.length} invoices, ${db.tasks.length} tasks).`,
);
