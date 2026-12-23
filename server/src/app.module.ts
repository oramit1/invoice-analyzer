import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './database.js';
import { InvoicesModule } from './invoices/invoices.module.js';

@Module({
  imports: [TypeOrmModule.forRoot(databaseOptions), InvoicesModule],
})
export class AppModule {}
