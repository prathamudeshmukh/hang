import { z } from 'zod';
import { hasBearerSecret } from './secret.ts';

export const STATUS = { ok: 200, badRequest: 400, unauthorized: 401, notAllowed: 405, internal: 500 } as const;

export function reply(status: number, outcome: string): Response {
  return Response.json({ outcome }, { status });
}

async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T | undefined> {
  try {
    const parsed = schema.safeParse(await req.json());
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export interface TriggerContract<T> {
  readonly secret: string;
  readonly body: z.ZodType<T>;
  /** What a caller with another body is told. */
  readonly required: string;
}

export type TriggerRequest<T> = { readonly body: T } | { readonly rejection: Response };

/** The request every trigger sends (SPEC §4): POST, shared secret, and an id and nothing else. */
export async function readTriggerRequest<T>(req: Request, { secret, body, required }: TriggerContract<T>): Promise<TriggerRequest<T>> {
  if (req.method !== 'POST') return { rejection: reply(STATUS.notAllowed, 'method not allowed') };
  if (!hasBearerSecret(req, secret)) return { rejection: reply(STATUS.unauthorized, 'unauthorized') };
  const read = await readBody(req, body);
  return read === undefined ? { rejection: reply(STATUS.badRequest, required) } : { body: read };
}

const itemBody = z.object({ item_id: z.uuid() });

export type ItemRequest = { readonly itemId: string } | { readonly rejection: Response };

export async function readItemRequest(req: Request, secret: string): Promise<ItemRequest> {
  const request = await readTriggerRequest(req, { secret, body: itemBody, required: 'item_id required' });
  return 'rejection' in request ? request : { itemId: request.body.item_id };
}

/** Only the error's class: messages may quote a URL (fetch, DB), and URLs never reach logs (SPEC §7). */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}
