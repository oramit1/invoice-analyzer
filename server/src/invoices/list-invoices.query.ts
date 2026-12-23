import { IsIn, IsOptional } from 'class-validator';
import type { InvoiceStatus } from './invoice.entity.js';

export class ListInvoicesQuery {
  @IsOptional()
  @IsIn(['OK', 'BLOCKED'])
  status?: InvoiceStatus;

  @IsOptional()
  @IsIn(['true', 'false'])
  handled?: 'true' | 'false';
}
