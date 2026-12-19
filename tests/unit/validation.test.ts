import { describe, expect, it } from 'vitest';
import {
  MAX_BODY_BYTES,
  MAX_CAPTION_CHARS,
  MAX_JSON_DEPTH,
  MAX_KEY_IMAGES,
  extractKeyImageIds,
  extractPlainText,
  listStudiesQuerySchema,
  parseSafeJsonRequest,
  patchReportBodySchema,
  signReportBodySchema,
  studyIdSchema,
} from '@/lib/validation';
import type { ReportDocument } from '@/lib/types';

function makeJsonRequest(
  body: string,
  contentType: string | null = 'application/json',
  extraHeaders: Record<string, string> = {},
): Request {
  const headers = new Headers(extraHeaders);
  if (contentType !== null) {
    headers.set('content-type', contentType);
  }
  return new Request('http://localhost:3000/api/studies/study-01/report', {
    method: 'PATCH',
    headers,
    body,
  });
}

const VALID_DOC: ReportDocument = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Findings' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Oblique tear of the ' },
        {
          type: 'text',
          text: 'right medial meniscus',
          marks: [{ type: 'bold' }, { type: 'italic' }],
        },
        { type: 'hardBreak' },
        { type: 'text', text: 'Small effusion.' },
      ],
    },
    {
      type: 'keyImage',
      attrs: {
        imageId: 'img-01-1',
        caption: 'Posterior horn tear on sagittal T2.',
      },
    },
    {
      type: 'orderedList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Medial meniscal tear.' }],
            },
          ],
        },
      ],
    },
  ],
};

describe('parseSafeJsonRequest', () => {
  it('accepts valid JSON with charset parameter', async () => {
    const req = makeJsonRequest(
      JSON.stringify({ expectedVersion: 1, content: VALID_DOC }),
      'application/json; charset=utf-8',
    );
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toMatchObject({ expectedVersion: 1 });
    }
  });

  it('accepts valid 2-level nested lists with formatted text marks within MAX_JSON_DEPTH', async () => {
    const nestedListDoc: ReportDocument = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Primary finding' }],
                },
                {
                  type: 'orderedList',
                  content: [
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'Nested detail',
                              marks: [{ type: 'bold' }, { type: 'italic' }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const req = makeJsonRequest(
      JSON.stringify({ expectedVersion: 2, content: nestedListDoc }),
    );
    const safe = await parseSafeJsonRequest(req);
    expect(safe.ok).toBe(true);
    if (safe.ok) {
      expect(patchReportBodySchema.safeParse(safe.data).success).toBe(true);
    }
  });

  it('rejects non-JSON content types with 415', async () => {
    const req = makeJsonRequest('{"a":1}', 'text/plain');
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(415);
      expect(result.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    }
  });

  it('rejects missing content type with 415', async () => {
    const req = makeJsonRequest('{"a":1}', null);
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(415);
      expect(result.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    }
  });

  it('rejects malformed or truncated JSON with 400', async () => {
    const req = makeJsonRequest('{"expectedVersion": 1, "content": ');
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.code).toBe('INVALID_JSON');
    }
  });

  it('rejects oversized body exceeding MAX_BODY_BYTES with 413', async () => {
    const oversized = JSON.stringify({ pad: 'x'.repeat(MAX_BODY_BYTES + 256) });
    const req = makeJsonRequest(oversized);
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(413);
      expect(result.code).toBe('PAYLOAD_TOO_LARGE');
    }
  });

  it('rejects deeply nested JSON objects (500 levels) with 400 without crashing', async () => {
    const depth = 500;
    const nested = '{"a":'.repeat(depth) + '1' + '}'.repeat(depth);
    const req = makeJsonRequest(nested);
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.code).toBe('NESTING_DEPTH_EXCEEDED');
    }
  });

  it('rejects deeply nested arrays exceeding MAX_JSON_DEPTH with 400', async () => {
    const depth = MAX_JSON_DEPTH + 4;
    const nested = '['.repeat(depth) + '1' + ']'.repeat(depth);
    const req = makeJsonRequest(`{"x":${nested}}`);
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.code).toBe('NESTING_DEPTH_EXCEEDED');
    }
  });

  it('rejects prototype-pollution keys with 400', async () => {
    const req = makeJsonRequest('{"__proto__":{"polluted":true}}');
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.code).toBe('INVALID_JSON');
    }
  });

  it('rejects non-object top-level JSON values with 400', async () => {
    const req = makeJsonRequest('[1, 2, 3]');
    const result = await parseSafeJsonRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.code).toBe('INVALID_JSON');
    }
  });
});

describe('report & query schemas', () => {
  it('accepts valid patchReportBodySchema payload', () => {
    const parsed = patchReportBodySchema.safeParse({
      expectedVersion: 2,
      content: VALID_DOC,
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid expectedVersion values', () => {
    expect(
      patchReportBodySchema.safeParse({ expectedVersion: 0, content: VALID_DOC })
        .success,
    ).toBe(false);
    expect(
      patchReportBodySchema.safeParse({ expectedVersion: 1.5, content: VALID_DOC })
        .success,
    ).toBe(false);
  });

  it('rejects unknown TipTap node types and unknown marks', () => {
    const badNodeDoc = {
      type: 'doc',
      content: [{ type: 'script', content: [{ type: 'text', text: 'alert(1)' }] }],
    };
    expect(
      patchReportBodySchema.safeParse({ expectedVersion: 1, content: badNodeDoc })
        .success,
    ).toBe(false);

    const badMarkDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'hi', marks: [{ type: 'link' }] }],
        },
      ],
    };
    expect(
      patchReportBodySchema.safeParse({ expectedVersion: 1, content: badMarkDoc })
        .success,
    ).toBe(false);
  });

  it('rejects keyImage caption exceeding MAX_CAPTION_CHARS', () => {
    const longCaptionDoc: ReportDocument = {
      type: 'doc',
      content: [
        {
          type: 'keyImage',
          attrs: {
            imageId: 'img-01-1',
            caption: 'a'.repeat(MAX_CAPTION_CHARS + 1),
          },
        },
      ],
    };
    expect(
      patchReportBodySchema.safeParse({
        expectedVersion: 1,
        content: longCaptionDoc,
      }).success,
    ).toBe(false);
  });

  it('rejects documents exceeding MAX_KEY_IMAGES', () => {
    const tooManyImagesDoc: ReportDocument = {
      type: 'doc',
      content: Array.from({ length: MAX_KEY_IMAGES + 1 }, () => ({
        type: 'keyImage' as const,
        attrs: { imageId: 'img-01-1', caption: 'cap' },
      })),
    };
    expect(
      patchReportBodySchema.safeParse({
        expectedVersion: 1,
        content: tooManyImagesDoc,
      }).success,
    ).toBe(false);
  });

  it('validates signReportBodySchema with and without content', () => {
    expect(signReportBodySchema.safeParse({ expectedVersion: 3 }).success).toBe(
      true,
    );
    expect(
      signReportBodySchema.safeParse({ expectedVersion: 3, content: VALID_DOC })
        .success,
    ).toBe(true);
  });

  it('validates studyIdSchema and listStudiesQuerySchema', () => {
    expect(studyIdSchema.safeParse('study-01').success).toBe(true);
    expect(studyIdSchema.safeParse('../etc/passwd').success).toBe(false);
    expect(studyIdSchema.safeParse('').success).toBe(false);

    expect(
      listStudiesQuerySchema.safeParse({ status: 'draft', q: 'knee' }).success,
    ).toBe(true);
    expect(
      listStudiesQuerySchema.safeParse({ status: 'unknown' }).success,
    ).toBe(false);
  });

  it('extracts key image IDs and plain text accurately', () => {
    expect(extractKeyImageIds(VALID_DOC)).toEqual(['img-01-1']);
    const text = extractPlainText(VALID_DOC);
    expect(text).toContain('Findings');
    expect(text).toContain('right medial meniscus');
    expect(text).toContain('Medial meniscal tear.');
  });
});
