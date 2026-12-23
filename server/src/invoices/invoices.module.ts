import { Module } from '@nestjs/common';
import {
  INVOICE_EXTRACTOR,
  type InvoiceExtractor,
} from '../extraction/extractor.js';
import { FakeExtractor } from '../extraction/fake.extractor.js';
import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

function createExtractor(): InvoiceExtractor {
  const name = process.env.EXTRACTOR;
  if (name === 'fake') return new FakeExtractor();
  throw new Error(`EXTRACTOR "${name}" is not supported`);
}

@Module({
  controllers: [InvoicesController],
  providers: [
    InvoicesService,
    { provide: INVOICE_EXTRACTOR, useFactory: createExtractor },
  ],
})
export class InvoicesModule {}
