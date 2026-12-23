import { Equals, IsIn, ValidateIf } from 'class-validator';
import type { InvoiceDecision } from './invoice.entity.js';

export class UpdateInvoiceDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['APPROVED', 'REJECTED'])
  decision?: InvoiceDecision;

  /** A payment cannot be undone, so only `true` is accepted. */
  @ValidateIf((_, value) => value !== undefined)
  @Equals(true)
  paid?: true;
}
