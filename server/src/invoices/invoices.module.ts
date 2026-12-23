import { Module } from '@nestjs/common';
import {
  INVOICE_EXTRACTOR,
  type InvoiceExtractor,
} from '../extraction/extractor.js';
import { FakeExtractor } from '../extraction/fake.extractor.js';
import { GeminiExtractor } from '../extraction/gemini.extractor.js';
import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

function createExtractor(): InvoiceExtractor {
  const { EXTRACTOR: name, GEMINI_API_KEY, GEMINI_MODEL } = process.env;
  if (name === 'fake') return new FakeExtractor();
  if (name === 'gemini') {
    if (!GEMINI_API_KEY || !GEMINI_MODEL) {
      throw new Error('GEMINI_API_KEY and GEMINI_MODEL are missing in .env');
    }
    return new GeminiExtractor(GEMINI_API_KEY, GEMINI_MODEL);
  }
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
