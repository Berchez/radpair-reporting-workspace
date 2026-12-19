import { z } from 'zod';
import type { ApiErrorDetail, ReportDocument } from '@/lib/types';

export const MAX_BODY_BYTES = 131_072; // 128 KB
export const MAX_JSON_DEPTH = 12;
export const MAX_DOC_NODES = 2_000;
export const MAX_TEXT_CHARS = 50_000;
export const MAX_KEY_IMAGES = 24;
export const MAX_CAPTION_CHARS = 300;
export const MIN_SIGNED_TEXT_CHARS = 10;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type SafeJsonResult =
  | { ok: true; data: Record<string, unknown> }
  | {
      ok: false;
      status: 400 | 413 | 415;
      code:
        | 'UNSUPPORTED_MEDIA_TYPE'
        | 'PAYLOAD_TOO_LARGE'
        | 'INVALID_JSON'
        | 'NESTING_DEPTH_EXCEEDED';
      message: string;
    };

function hasJsonContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const mediaType = contentType.split(';')[0]?.trim().toLowerCase();
  return mediaType === 'application/json';
}

function exceedsRawJsonDepth(raw: string, maxDepth: number): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      depth += 1;
      if (depth > maxDepth) {
        return true;
      }
    } else if (ch === '}' || ch === ']') {
      depth = Math.max(0, depth - 1);
    }
  }

  return false;
}

function containsForbiddenKeys(root: unknown): boolean {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== 'object') {
      continue;
    }
    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i++) {
        stack.push(current[i]);
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    const keys = Object.keys(record);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!;
      if (FORBIDDEN_KEYS.has(key)) {
        return true;
      }
      stack.push(record[key]);
    }
  }
  return false;
}

async function readBoundedBytes(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false };
    }
  }

  if (!request.body) {
    return { ok: true, bytes: new Uint8Array(0) };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes: merged };
}

export async function parseSafeJsonRequest(
  request: Request,
): Promise<SafeJsonResult> {
  if (!hasJsonContentType(request.headers.get('content-type'))) {
    return {
      ok: false,
      status: 415,
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Content-Type must be application/json.',
    };
  }

  let bodyResult: { ok: true; bytes: Uint8Array } | { ok: false };
  try {
    bodyResult = await readBoundedBytes(request, MAX_BODY_BYTES);
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Unable to read request body.',
    };
  }

  if (!bodyResult.ok) {
    return {
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: `Request body exceeds maximum allowed size of ${MAX_BODY_BYTES} bytes.`,
    };
  }

  let rawText: string;
  try {
    rawText = new TextDecoder('utf-8', { fatal: true }).decode(bodyResult.bytes);
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body must be valid UTF-8 encoded JSON.',
    };
  }

  if (rawText.trim().length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body cannot be empty.',
    };
  }

  if (exceedsRawJsonDepth(rawText, MAX_JSON_DEPTH)) {
    return {
      ok: false,
      status: 400,
      code: 'NESTING_DEPTH_EXCEEDED',
      message: `JSON nesting exceeds maximum allowed depth of ${MAX_JSON_DEPTH}.`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON payload.',
    };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body must be a JSON object.',
    };
  }

  if (containsForbiddenKeys(parsed)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Payload contains disallowed property names.',
    };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}

export const studyIdSchema = z
  .string()
  .trim()
  .min(1, 'Study ID is required.')
  .max(64, 'Study ID is too long.')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Study ID contains invalid characters.');

const imageIdSchema = z
  .string()
  .trim()
  .min(1, 'Image ID is required.')
  .max(64, 'Image ID is too long.')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Image ID contains invalid characters.');

export const listStudiesQuerySchema = z.object({
  status: z.enum(['all', 'unread', 'draft', 'signed']).default('all'),
  q: z
    .string()
    .max(100, 'Search query must be 100 characters or fewer.')
    .default(''),
});

const reportMarkSchema = z
  .object({
    type: z.enum(['bold', 'italic', 'underline']),
  })
  .strict();

const textNodeSchema = z
  .object({
    type: z.literal('text'),
    text: z.string().min(1).max(MAX_TEXT_CHARS),
    marks: z.array(reportMarkSchema).max(3).optional(),
  })
  .strict();

const hardBreakNodeSchema = z
  .object({
    type: z.literal('hardBreak'),
  })
  .strict();

const inlineNodeSchema = z.discriminatedUnion('type', [
  textNodeSchema,
  hardBreakNodeSchema,
]);

const paragraphNodeSchema = z
  .object({
    type: z.literal('paragraph'),
    content: z.array(inlineNodeSchema).max(500).optional(),
  })
  .strict();

const headingNodeSchema = z
  .object({
    type: z.literal('heading'),
    attrs: z
      .object({
        level: z.union([z.literal(2), z.literal(3)]),
      })
      .strict(),
    content: z.array(inlineNodeSchema).max(200).optional(),
  })
  .strict();

const keyImageNodeSchema = z
  .object({
    type: z.literal('keyImage'),
    attrs: z
      .object({
        imageId: imageIdSchema,
        caption: z
          .string()
          .max(
            MAX_CAPTION_CHARS,
            `Caption must be ${MAX_CAPTION_CHARS} characters or fewer.`,
          ),
      })
      .strict(),
  })
  .strict();

const leafListItemSchema = z
  .object({
    type: z.literal('listItem'),
    content: z.array(paragraphNodeSchema).min(1).max(20),
  })
  .strict();

const nestedBulletListSchema = z
  .object({
    type: z.literal('bulletList'),
    content: z.array(leafListItemSchema).min(1).max(100),
  })
  .strict();

const nestedOrderedListSchema = z
  .object({
    type: z.literal('orderedList'),
    attrs: z
      .object({
        start: z.number().int().min(1).max(999).optional(),
      })
      .strict()
      .optional(),
    content: z.array(leafListItemSchema).min(1).max(100),
  })
  .strict();

const listItemSchema = z
  .object({
    type: z.literal('listItem'),
    content: z
      .array(
        z.discriminatedUnion('type', [
          paragraphNodeSchema,
          nestedBulletListSchema,
          nestedOrderedListSchema,
        ]),
      )
      .min(1)
      .max(25),
  })
  .strict();

const bulletListNodeSchema = z
  .object({
    type: z.literal('bulletList'),
    content: z.array(listItemSchema).min(1).max(200),
  })
  .strict();

const orderedListNodeSchema = z
  .object({
    type: z.literal('orderedList'),
    attrs: z
      .object({
        start: z.number().int().min(1).max(999).optional(),
      })
      .strict()
      .optional(),
    content: z.array(listItemSchema).min(1).max(200),
  })
  .strict();

const blockNodeSchema = z.discriminatedUnion('type', [
  paragraphNodeSchema,
  headingNodeSchema,
  bulletListNodeSchema,
  orderedListNodeSchema,
  keyImageNodeSchema,
]);

export const reportDocumentSchema = z
  .object({
    type: z.literal('doc'),
    content: z.array(blockNodeSchema).min(1).max(MAX_DOC_NODES),
  })
  .strict()
  .superRefine((doc, ctx) => {
    let totalNodes = 1;
    let totalTextChars = 0;
    let totalKeyImages = 0;

    const stack: unknown[] = [...doc.content];
    while (stack.length > 0) {
      const node = stack.pop() as Record<string, unknown> | undefined;
      if (!node || typeof node !== 'object') continue;
      totalNodes += 1;
      if (node.type === 'keyImage') {
        totalKeyImages += 1;
      }
      if (node.type === 'text' && typeof node.text === 'string') {
        totalTextChars += node.text.length;
      }
      if (Array.isArray(node.content)) {
        for (const child of node.content) {
          stack.push(child);
        }
      }
    }

    if (totalNodes > MAX_DOC_NODES) {
      ctx.addIssue({
        code: 'custom',
        path: ['content'],
        message: `Report exceeds maximum node count of ${MAX_DOC_NODES}.`,
      });
    }
    if (totalTextChars > MAX_TEXT_CHARS) {
      ctx.addIssue({
        code: 'custom',
        path: ['content'],
        message: `Report text exceeds maximum length of ${MAX_TEXT_CHARS} characters.`,
      });
    }
    if (totalKeyImages > MAX_KEY_IMAGES) {
      ctx.addIssue({
        code: 'custom',
        path: ['content'],
        message: `Report cannot contain more than ${MAX_KEY_IMAGES} key images.`,
      });
    }
  }) as z.ZodType<ReportDocument>;

const expectedVersionSchema = z
  .number()
  .int('expectedVersion must be an integer.')
  .min(1, 'expectedVersion must be at least 1.')
  .max(1_000_000_000);

export const patchReportBodySchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    content: reportDocumentSchema,
  })
  .strict();

export const signReportBodySchema = z
  .object({
    expectedVersion: expectedVersionSchema,
    content: reportDocumentSchema.optional(),
  })
  .strict();

export function formatZodIssues(error: z.ZodError): ApiErrorDetail[] {
  return error.issues.slice(0, 10).map((issue) => ({
    path: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

export function extractKeyImageIds(doc: ReportDocument): string[] {
  const ids: string[] = [];
  for (const block of doc.content) {
    if (block.type === 'keyImage') {
      ids.push(block.attrs.imageId);
    }
  }
  return ids;
}

function collectInlineText(
  nodes: Array<{ type: string; text?: string }> | undefined,
): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'text') return node.text ?? '';
      if (node.type === 'hardBreak') return '\n';
      return '';
    })
    .join('');
}

export function extractPlainText(doc: ReportDocument): string {
  const lines: string[] = [];

  for (const block of doc.content) {
    if (block.type === 'heading' || block.type === 'paragraph') {
      const text = collectInlineText(block.content).trim();
      if (text) lines.push(text);
    } else if (block.type === 'bulletList' || block.type === 'orderedList') {
      for (const item of block.content) {
        for (const child of item.content) {
          if (child.type === 'paragraph') {
            const text = collectInlineText(child.content).trim();
            if (text) lines.push(text);
          } else if (
            child.type === 'bulletList' ||
            child.type === 'orderedList'
          ) {
            for (const nestedItem of child.content) {
              for (const nestedParagraph of nestedItem.content) {
                const text = collectInlineText(nestedParagraph.content).trim();
                if (text) lines.push(text);
              }
            }
          }
        }
      }
    }
  }

  return lines.join('\n');
}
