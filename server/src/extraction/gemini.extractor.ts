import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  extractedInvoiceSchema,
  namePairsSchema,
  type InvoiceExtractor,
  type InvoiceFile,
} from './extractor.js';
import { EXTRACT_PROMPT, MATCH_PROMPT } from './prompt.js';

type Input =
  | { type: 'text'; text: string }
  | { type: 'document'; data: string; mime_type: 'application/pdf' };

export class GeminiExtractor implements InvoiceExtractor {
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new GoogleGenAI({ apiKey });
  }

  extract(file: InvoiceFile, signal: AbortSignal): Promise<unknown> {
    const input: Input =
      file.mimeType === 'application/pdf'
        ? {
            type: 'document',
            data: file.content.toString('base64'),
            mime_type: 'application/pdf',
          }
        : { type: 'text', text: file.content.toString('utf8') };
    return this.ask(EXTRACT_PROMPT, input, extractedInvoiceSchema, signal);
  }

  matchNames(
    _file: InvoiceFile,
    invoiceNames: string[],
    orderNames: string[],
    signal: AbortSignal,
  ): Promise<unknown> {
    const text = JSON.stringify({ invoiceNames, orderNames });
    return this.ask(
      MATCH_PROMPT,
      { type: 'text', text },
      namePairsSchema,
      signal,
    );
  }

  private async ask(
    prompt: string,
    input: Input,
    schema: z.ZodType,
    signal: AbortSignal,
  ): Promise<unknown> {
    const answer = await this.client.interactions.create(
      {
        model: this.model,
        system_instruction: prompt,
        input: [input],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: z.toJSONSchema(schema, { io: 'input' }),
        },
        generation_config: { thinking_level: 'minimal' },
        store: false, // Google does not keep the invoice for later retrieval.
      },
      { signal, maxRetries: 0 }, // The service already retries once.
    );
    if (answer.status !== 'completed' || !answer.output_text) {
      throw new Error(`Gemini returned no answer (status: ${answer.status})`);
    }
    return parseJson(answer.output_text);
  }
}

/** The original error quotes the text, and invoice content must not be logged. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Gemini returned invalid JSON');
  }
}
