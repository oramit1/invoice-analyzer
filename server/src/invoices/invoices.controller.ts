import {
  BadRequestException,
  Body,
  Catch,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  PayloadTooLargeException,
  Post,
  Query,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { Invoice } from './invoice.entity.js';
import { InvoicesService } from './invoices.service.js';
import { ListInvoicesQuery } from './list-invoices.query.js';
import { UpdateInvoiceDto } from './update-invoice.dto.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Nest answers 413 for a file over the limit. The API promises 400. */
@Catch(PayloadTooLargeException)
class FileTooLargeFilter implements ExceptionFilter {
  catch(_: PayloadTooLargeException, host: ArgumentsHost) {
    const error = new BadRequestException('The file is larger than 5 MB');
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(error.getStatus())
      .json(error.getResponse());
  }
}

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Post()
  @UseFilters(FileTooLargeFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_FILE_BYTES },
      defParamCharset: 'utf8', // Hebrew file names
    }),
  )
  upload(@UploadedFile() file?: Express.Multer.File): Promise<Invoice> {
    if (!file) throw new BadRequestException('A file is required');
    if (!isPdfOrText(file)) {
      throw new BadRequestException('Only PDF and text files are supported');
    }
    return this.invoices.create({
      name: file.originalname,
      mimeType: file.mimetype,
      content: file.buffer,
    });
  }

  @Get()
  list(@Query() query: ListInvoicesQuery): Promise<Invoice[]> {
    return this.invoices.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number): Promise<Invoice> {
    return this.invoices.get(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
  ): Promise<Invoice> {
    if (dto?.decision === undefined && dto?.paid === undefined) {
      throw new BadRequestException('Send a decision or paid');
    }
    return this.invoices.update(id, dto);
  }
}

function isPdfOrText({ mimetype, buffer }: Express.Multer.File): boolean {
  if (mimetype === 'application/pdf') {
    return buffer.subarray(0, 5).toString('latin1') === '%PDF-';
  }
  return mimetype === 'text/plain';
}
