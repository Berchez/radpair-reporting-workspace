import { config as loadEnv } from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, getDb } from '@/db';
import { reports } from '@/db/schema';
import { SEED_STUDIES, seedDatabase } from '@/db/seed';
import type { ReportDocument } from '@/lib/types';
import { MAX_BODY_BYTES } from '@/lib/validation';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as listStudies } from '@/app/api/studies/route';
import { GET as getStudy } from '@/app/api/studies/[id]/route';
import { PATCH as patchReport } from '@/app/api/studies/[id]/report/route';
import { POST as signReport } from '@/app/api/studies/[id]/report/sign/route';

loadEnv({ path: '.env.local' });
loadEnv();

const TEST_STUDY_ID = 'study-02';
const SIGNED_STUDY_ID = 'study-06';

async function resetTestStudy() {
  const db = getDb();
  const seed = SEED_STUDIES.find((s) => s.id === TEST_STUDY_ID)!;
  await db
    .update(reports)
    .set({
      status: seed.report.status,
      content: seed.report.content,
      version: seed.report.version,
      signedAt: seed.report.signedAt,
      updatedAt: seed.report.updatedAt,
    })
    .where(eq(reports.studyId, TEST_STUDY_ID));
}

function makeRequest(
  url: string,
  method: string,
  body?: string,
  contentType: string | null = 'application/json',
): Request {
  const headers = new Headers();
  if (contentType !== null) {
    headers.set('content-type', contentType);
  }
  return new Request(url, {
    method,
    headers,
    body,
  });
}

const UPDATED_DOC: ReportDocument = {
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
        { type: 'text', text: 'Patchy airspace opacity in the right lower lobe.' },
      ],
    },
    {
      type: 'keyImage',
      attrs: {
        imageId: 'img-02-1',
        caption: 'PA chest showing right lower lobe opacity.',
      },
    },
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Impression' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Right lower lobe pneumonia.' }],
    },
  ],
};

describe('Radiology Reporting API (PostgreSQL integration)', () => {
  beforeAll(async () => {
    await seedDatabase();
    await resetTestStudy();
  });

  afterAll(async () => {
    await resetTestStudy();
    await closeDb();
  });

  it('GET /api/health confirms PostgreSQL connectivity', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBeTruthy();
    expect(res.headers.get('server-timing')).toMatch(/^app;dur=\d+\.\d$/);
    const body = await res.json();
    expect(body).toMatchObject({ status: 'ok', database: 'connected' });
  });

  it('GET /api/studies lists seeded studies, filters cleanly, and rejects bad query params', async () => {
    const allRes = await listStudies(
      new Request('http://localhost:3000/api/studies', {
        headers: { 'x-request-id': 'integration-list-check' },
      }),
    );
    expect(allRes.status).toBe(200);
    expect(allRes.headers.get('x-request-id')).toBe('integration-list-check');
    expect(allRes.headers.get('server-timing')).toMatch(/^app;dur=\d+\.\d$/);
    const allBody = await allRes.json();
    expect(allBody.studies.length).toBeGreaterThanOrEqual(10);

    const signedRes = await listStudies(
      new Request('http://localhost:3000/api/studies?status=signed'),
    );
    expect(signedRes.status).toBe(200);
    const signedBody = await signedRes.json();
    expect(signedBody.studies.length).toBeGreaterThanOrEqual(2);
    expect(
      signedBody.studies.every(
        (s: { reportStatus: string }) => s.reportStatus === 'signed',
      ),
    ).toBe(true);

    const searchRes = await listStudies(
      new Request('http://localhost:3000/api/studies?q=Knee'),
    );
    expect(searchRes.status).toBe(200);
    const searchBody = await searchRes.json();
    expect(searchBody.studies).toHaveLength(1);
    expect(searchBody.studies[0].id).toBe('study-01');

    const invalidRes = await listStudies(
      new Request('http://localhost:3000/api/studies?status=bogus'),
    );
    expect(invalidRes.status).toBe(400);
  });

  it('GET /api/studies/[id] returns study detail, 404 on unknown, and 400 on malformed id', async () => {
    const okRes = await getStudy(
      new Request('http://localhost:3000/api/studies/study-01'),
      { params: Promise.resolve({ id: 'study-01' }) },
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.study.id).toBe('study-01');
    expect(okBody.images).toHaveLength(4);
    expect(okBody.report.studyId).toBe('study-01');

    const notFoundRes = await getStudy(
      new Request('http://localhost:3000/api/studies/study-999'),
      { params: Promise.resolve({ id: 'study-999' }) },
    );
    expect(notFoundRes.status).toBe(404);

    const badIdRes = await getStudy(
      new Request('http://localhost:3000/api/studies/bad'),
      { params: Promise.resolve({ id: '../etc/passwd' }) },
    );
    expect(badIdRes.status).toBe(400);
  });

  it('PATCH /api/studies/[id]/report persists rich text & key images and rejects stale versions with 409', async () => {
    const saveRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        JSON.stringify({ expectedVersion: 1, content: UPDATED_DOC }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(saveRes.status).toBe(200);
    const saved = await saveRes.json();
    expect(saved.report.status).toBe('draft');
    expect(saved.report.version).toBe(2);
    expect(saved.report.content).toEqual(UPDATED_DOC);

    // Reload read confirms exact persistence
    const reloadRes = await getStudy(
      new Request(`http://localhost:3000/api/studies/${TEST_STUDY_ID}`),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    const reloaded = await reloadRes.json();
    expect(reloaded.report.content).toEqual(UPDATED_DOC);
    expect(reloaded.report.version).toBe(2);

    // Stale version from second tab returns 409 VERSION_CONFLICT with latestReport
    const staleRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        JSON.stringify({ expectedVersion: 1, content: UPDATED_DOC }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(staleRes.status).toBe(409);
    const conflict = await staleRes.json();
    expect(conflict.error.code).toBe('VERSION_CONFLICT');
    expect(conflict.latestReport.version).toBe(2);
  });

  it('PATCH rejects foreign keyImage IDs with 422 and never returns 500 on adversarial payloads', async () => {
    const foreignImgDoc: ReportDocument = {
      type: 'doc',
      content: [
        {
          type: 'keyImage',
          attrs: { imageId: 'img-01-1', caption: 'Wrong study image' },
        },
      ],
    };
    const foreignRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        JSON.stringify({ expectedVersion: 2, content: foreignImgDoc }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(foreignRes.status).toBe(422);
    expect((await foreignRes.json()).error.code).toBe('INVALID_KEY_IMAGE');

    // Malformed JSON -> 400
    const malformedRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        '{"expectedVersion": 2, "content": ',
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(malformedRes.status).toBe(400);

    // Non-JSON Content-Type -> 415
    const wrongTypeRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        '{"expectedVersion": 2}',
        'text/plain',
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(wrongTypeRes.status).toBe(415);

    // Oversized body -> 413
    const oversizedRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        JSON.stringify({ pad: 'z'.repeat(MAX_BODY_BYTES + 100) }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(oversizedRes.status).toBe(413);

    // 200-level deep nesting -> 400
    const deepNested = '{"a":'.repeat(200) + '1' + '}'.repeat(200);
    const deepRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        deepNested,
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(deepRes.status).toBe(400);
    expect((await deepRes.json()).error.code).toBe('NESTING_DEPTH_EXCEEDED');
  });

  it('POST /api/studies/[id]/report/sign enforces non-empty content, signs atomically, and locks against mutations', async () => {
    const emptyDoc: ReportDocument = {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };

    const emptySignRes = await signReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report/sign`,
        'POST',
        JSON.stringify({ expectedVersion: 2, content: emptyDoc }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(emptySignRes.status).toBe(422);
    expect((await emptySignRes.json()).error.code).toBe('EMPTY_REPORT');

    // Stale version rejected before signing
    const staleSignRes = await signReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report/sign`,
        'POST',
        JSON.stringify({ expectedVersion: 1, content: UPDATED_DOC }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(staleSignRes.status).toBe(409);
    expect((await staleSignRes.json()).error.code).toBe('VERSION_CONFLICT');

    // Valid atomic save + sign
    const signRes = await signReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report/sign`,
        'POST',
        JSON.stringify({ expectedVersion: 2, content: UPDATED_DOC }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(signRes.status).toBe(200);
    const signedBody = await signRes.json();
    expect(signedBody.report.status).toBe('signed');
    expect(signedBody.report.version).toBe(3);
    expect(signedBody.report.signedAt).toBeTruthy();

    // Server refuses any subsequent PATCH on signed report with 409 REPORT_SIGNED (even with foreign imageId)
    const mutateSignedRes = await patchReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report`,
        'PATCH',
        JSON.stringify({
          expectedVersion: 3,
          content: {
            type: 'doc',
            content: [
              {
                type: 'keyImage',
                attrs: { imageId: 'img-01-1', caption: 'Foreign on signed' },
              },
            ],
          },
        }),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(mutateSignedRes.status).toBe(409);
    expect((await mutateSignedRes.json()).error.code).toBe('REPORT_SIGNED');

    // Adversarial deeply nested payload on POST /sign returns 400 (never 500)
    const deepSignRes = await signReport(
      makeRequest(
        `http://localhost:3000/api/studies/${TEST_STUDY_ID}/report/sign`,
        'POST',
        '{"a":'.repeat(100) + '1' + '}'.repeat(100),
      ),
      { params: Promise.resolve({ id: TEST_STUDY_ID }) },
    );
    expect(deepSignRes.status).toBe(400);
    expect((await deepSignRes.json()).error.code).toBe('NESTING_DEPTH_EXCEEDED');

    // Server refuses re-signing an already signed seeded report
    const resignRes = await signReport(
      makeRequest(
        `http://localhost:3000/api/studies/${SIGNED_STUDY_ID}/report/sign`,
        'POST',
        JSON.stringify({ expectedVersion: 4 }),
      ),
      { params: Promise.resolve({ id: SIGNED_STUDY_ID }) },
    );
    expect(resignRes.status).toBe(409);
    expect((await resignRes.json()).error.code).toBe('REPORT_SIGNED');
  });
});
