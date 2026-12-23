import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, Not, type EntityManager } from 'typeorm';
import { ZodError } from 'zod';
import { check } from '../checks/check.js';
import {
  extractedInvoiceSchema,
  INVOICE_EXTRACTOR,
  namePairsSchema,
  type ExtractedInvoice,
  type InvoiceExtractor,
  type InvoiceFile,
} from '../extraction/extractor.js';
import { Order } from '../orders/order.entity.js';
import { InvoiceItem } from './invoice-item.entity.js';
import { Invoice } from './invoice.entity.js';
import type { ListInvoicesQuery } from './list-invoices.query.js';
import type { UpdateInvoiceDto } from './update-invoice.dto.js';

const MODEL_TIMEOUT_MS = 20_000;
const CHECK_LOCK = 1;

interface Reading {
  extracted: ExtractedInvoice | null;
  order: Order | null;
  itemMatches: (number | null)[];
  failed: boolean;
}

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(INVOICE_EXTRACTOR) private readonly extractor: InvoiceExtractor,
  ) {}

  async create(file: InvoiceFile): Promise<Invoice> {
    const startedAt = Date.now();

    // Saved before the extraction, so an upload is never lost.
    const { id } = await this.dataSource.getRepository(Invoice).save({
      fileName: file.name,
      status: 'BLOCKED',
      issues: [{ code: 'NOT_CHECKED', message: 'החשבונית עדיין לא נבדקה' }],
    });

    const reading = await this.read(id, file);
    const result = await this.checkAndSave(id, reading);

    const codes = result.issues.map(({ code }) => code).join(', ');
    this.logger.log(
      `Invoice ${id}: ${result.status} ${codes} (${Date.now() - startedAt} ms)`,
    );
    return this.get(id);
  }

  list({ status, handled }: ListInvoicesQuery): Promise<Invoice[]> {
    const query = this.dataSource
      .getRepository(Invoice)
      .createQueryBuilder('invoice')
      .leftJoinAndSelect('invoice.order', 'order')
      .addSelect(
        `CASE WHEN invoice.status = 'BLOCKED' AND invoice.decision IS NULL THEN 0 ELSE 1 END`,
        'priority',
      )
      .orderBy('priority', 'ASC')
      .addOrderBy('invoice.createdAt', 'DESC')
      .addOrderBy('invoice.id', 'DESC');

    if (status) query.andWhere('invoice.status = :status', { status });
    if (handled === 'true') query.andWhere('invoice.decision IS NOT NULL');
    if (handled === 'false') query.andWhere('invoice.decision IS NULL');
    return query.getMany();
  }

  async get(id: number): Promise<Invoice> {
    const invoice = await this.dataSource.getRepository(Invoice).findOne({
      where: { id },
      relations: { items: true, order: { items: true }, duplicateOf: true },
      order: { items: { id: 'ASC' }, order: { items: { id: 'ASC' } } },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${id} was not found`);
    return invoice;
  }

  async update(id: number, { decision, paid }: UpdateInvoiceDto) {
    await this.dataSource.transaction(async (manager) => {
      const invoice = await manager.findOne(Invoice, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!invoice) throw new NotFoundException(`Invoice ${id} was not found`);
      if (invoice.paidAt) {
        throw new ConflictException('The invoice was already paid');
      }

      if (decision) {
        invoice.decision = decision;
        invoice.decidedAt = new Date();
      }
      if (paid) {
        const allowed =
          invoice.decision === 'APPROVED' ||
          (invoice.status === 'OK' && invoice.decision !== 'REJECTED');
        if (!allowed) {
          throw new ConflictException(
            'A blocked or rejected invoice cannot be paid without approval',
          );
        }
        invoice.paidAt = new Date();
      }
      await manager.save(invoice);
    });
    return this.get(id);
  }

  /** Extraction and item matching. A model failure is a result, not an error. */
  private async read(id: number, file: InvoiceFile): Promise<Reading> {
    let extracted: ExtractedInvoice;
    try {
      extracted = await this.callModel(async (signal) =>
        extractedInvoiceSchema.parse(
          await this.extractor.extract(file, signal),
        ),
      );
    } catch (error) {
      this.logFailure(id, 'extraction', error);
      return { extracted: null, order: null, itemMatches: [], failed: true };
    }

    const order = extracted.orderNumber
      ? await this.dataSource.getRepository(Order).findOne({
          where: { orderNumber: extracted.orderNumber },
          relations: { items: true },
        })
      : null;
    if (!order) {
      const itemMatches = extracted.items.map(() => null);
      return { extracted, order, itemMatches, failed: false };
    }

    try {
      const itemMatches = await this.matchItems(file, extracted, order);
      return { extracted, order, itemMatches, failed: false };
    } catch (error) {
      this.logFailure(id, 'item matching', error);
      const itemMatches = extracted.items.map(() => null);
      return { extracted, order, itemMatches, failed: true };
    }
  }

  /** Exact names first, then one model call for all the others. */
  private async matchItems(
    file: InvoiceFile,
    { items }: ExtractedInvoice,
    order: Order,
  ): Promise<(number | null)[]> {
    const orderItemIds = new Map(
      order.items.map((item) => [item.name.trim(), item.id]),
    );
    const unknown = [...new Set(items.map(({ name }) => name))].filter(
      (name) => !orderItemIds.has(name),
    );

    const orderNames = new Map<string, string | null>();
    if (unknown.length > 0) {
      const pairs = await this.callModel(async (signal) =>
        namePairsSchema.parse(
          await this.extractor.matchNames(
            file,
            unknown,
            [...orderItemIds.keys()],
            signal,
          ),
        ),
      );
      for (const pair of pairs)
        orderNames.set(pair.invoiceName, pair.orderName);
    }

    // A name that is not in this order has no id, so it is dropped here.
    return items.map(({ name }) => {
      const orderName = orderNames.get(name) ?? name;
      return orderItemIds.get(orderName) ?? null;
    });
  }

  private checkAndSave(id: number, reading: Reading) {
    const { extracted, order, itemMatches, failed } = reading;

    return this.dataSource.transaction(async (manager) => {
      // One check at a time: two copies uploaded together must see each other.
      await manager.query('SELECT pg_advisory_xact_lock($1)', [CHECK_LOCK]);

      const result = check({
        invoice: failed ? null : extracted,
        order,
        itemMatches,
        earlierInvoices: await this.findEarlier(manager, id, extracted),
      });

      const { items = [], ...fields } = extracted ?? {};
      await manager.save(Invoice, {
        id,
        ...fields,
        orderId: order?.id ?? null,
        ...result,
      });
      await manager.save(
        InvoiceItem,
        items.map((item, index) => ({
          ...item,
          invoiceId: id,
          orderItemId: itemMatches[index],
        })),
      );
      return result;
    });
  }

  private async findEarlier(
    manager: EntityManager,
    id: number,
    extracted: ExtractedInvoice | null,
  ): Promise<Invoice[]> {
    if (!extracted?.supplierName) return [];
    return manager.find(Invoice, {
      where: {
        id: Not(id),
        supplierName: extracted.supplierName,
      },
      order: { id: 'ASC' },
    });
  }

  /** 20 seconds per attempt, one retry. */
  private async callModel<T>(
    call: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    try {
      return await withTimeout(call);
    } catch (error) {
      this.logger.warn(`Model call failed, retrying: ${errorName(error)}`);
      return withTimeout(call);
    }
  }

  private logFailure(id: number, step: string, error: unknown) {
    this.logger.error(`Invoice ${id}: ${step} failed: ${errorName(error)}`);
  }
}

function withTimeout<T>(call: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const signal = AbortSignal.timeout(MODEL_TIMEOUT_MS);
  const timeout = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () =>
      reject(new Error('The model did not answer in time')),
    );
  });
  return Promise.race([call(signal), timeout]);
}

function errorName(error: unknown): string {
  if (error instanceof ZodError) {
    const fields = error.issues.map(({ path }) => path.join('.') || 'root');
    return `Invalid model answer: ${fields.join(', ')}`;
  }
  return error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown';
}
