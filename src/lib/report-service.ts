import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { reports, studies, studyImages } from '@/db/schema';
import type {
  ApiErrorDetail,
  ReportDocument,
  ReportRecord,
  ReportStatus,
  StudyDetailResponse,
  StudyImage,
  StudyListItem,
} from '@/lib/types';
import {
  MIN_SIGNED_TEXT_CHARS,
  extractKeyImageIds,
  extractPlainText,
} from '@/lib/validation';

function serializeReport(row: typeof reports.$inferSelect): ReportRecord {
  return {
    id: row.id,
    studyId: row.studyId,
    status: row.status,
    content: row.content,
    version: row.version,
    signedAt: row.signedAt ? row.signedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeImage(row: typeof studyImages.$inferSelect): StudyImage {
  return {
    id: row.id,
    studyId: row.studyId,
    sortOrder: row.sortOrder,
    seriesLabel: row.seriesLabel,
    imageUrl: row.imageUrl,
    width: row.width,
    height: row.height,
    defaultCaption: row.defaultCaption,
  };
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}

export async function listStudies(params: {
  status: 'all' | ReportStatus;
  q: string;
}): Promise<StudyListItem[]> {
  const db = getDb();

  const rows = await db
    .select({
      study: studies,
      report: reports,
      imageCount: sql<number>`(SELECT count(*)::int FROM study_images WHERE study_images.study_id = ${studies.id})`,
    })
    .from(studies)
    .innerJoin(reports, eq(reports.studyId, studies.id))
    .where(params.status === 'all' ? undefined : eq(reports.status, params.status))
    .orderBy(
      sql`CASE ${reports.status} WHEN 'unread' THEN 1 WHEN 'draft' THEN 2 WHEN 'signed' THEN 3 ELSE 4 END`,
      desc(studies.studyDate),
    );

  const normalizedQuery = params.q.trim().toLowerCase();

  const matchedRows = rows.filter(({ study }) => {
    if (!normalizedQuery) return true;
    const haystack = [
      study.accessionNumber,
      study.patientName,
      study.patientMrn,
      study.modality,
      study.bodyPart,
      study.description,
      study.clinicalIndication,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const studyIds = matchedRows.map(({ study }) => study.id);
  const previewMap = new Map<
    string,
    Array<{ id: string; seriesLabel: string; imageUrl: string }>
  >();

  if (studyIds.length > 0) {
    const allImages = await db
      .select({
        id: studyImages.id,
        studyId: studyImages.studyId,
        seriesLabel: studyImages.seriesLabel,
        imageUrl: studyImages.imageUrl,
      })
      .from(studyImages)
      .where(inArray(studyImages.studyId, studyIds))
      .orderBy(asc(studyImages.sortOrder));

    for (const img of allImages) {
      const list = previewMap.get(img.studyId) ?? [];
      if (list.length < 4) {
        list.push({
          id: img.id,
          seriesLabel: img.seriesLabel,
          imageUrl: img.imageUrl,
        });
        previewMap.set(img.studyId, list);
      }
    }
  }

  return matchedRows.map(({ study, report, imageCount }) => ({
    id: study.id,
    accessionNumber: study.accessionNumber,
    patientName: study.patientName,
    patientMrn: study.patientMrn,
    patientAge: study.patientAge,
    patientSex: study.patientSex,
    modality: study.modality,
    bodyPart: study.bodyPart,
    laterality: study.laterality,
    description: study.description,
    clinicalIndication: study.clinicalIndication,
    studyDate: study.studyDate.toISOString(),
    imageCount: Number(imageCount),
    previewImages: previewMap.get(study.id) ?? [],
    reportStatus: report.status,
    reportVersion: report.version,
    reportUpdatedAt: report.updatedAt.toISOString(),
    reportSignedAt: report.signedAt ? report.signedAt.toISOString() : null,
  }));
}

export async function getStudyDetail(
  studyId: string,
): Promise<StudyDetailResponse | null> {
  const db = getDb();

  const [studyRow] = await db
    .select()
    .from(studies)
    .where(eq(studies.id, studyId))
    .limit(1);

  if (!studyRow) return null;

  const [imageRows, reportRows] = await Promise.all([
    db
      .select()
      .from(studyImages)
      .where(eq(studyImages.studyId, studyId))
      .orderBy(asc(studyImages.sortOrder)),
    db.select().from(reports).where(eq(reports.studyId, studyId)).limit(1),
  ]);

  const reportRow = reportRows[0];
  if (!reportRow) return null;

  return {
    study: {
      id: studyRow.id,
      accessionNumber: studyRow.accessionNumber,
      patientName: studyRow.patientName,
      patientMrn: studyRow.patientMrn,
      patientAge: studyRow.patientAge,
      patientSex: studyRow.patientSex,
      modality: studyRow.modality,
      bodyPart: studyRow.bodyPart,
      laterality: studyRow.laterality,
      description: studyRow.description,
      clinicalIndication: studyRow.clinicalIndication,
      studyDate: studyRow.studyDate.toISOString(),
    },
    images: imageRows.map(serializeImage),
    report: serializeReport(reportRow),
  };
}

export type MutationResult =
  | { ok: true; report: ReportRecord }
  | {
      ok: false;
      status: 404 | 409 | 422;
      code: string;
      message: string;
      details?: ApiErrorDetail[];
      latestReport?: ReportRecord;
    };

async function validateKeyImagesForStudy(
  studyId: string,
  doc: ReportDocument,
): Promise<ApiErrorDetail[] | null> {
  const referencedIds = extractKeyImageIds(doc);
  if (referencedIds.length === 0) return null;

  const db = getDb();
  const validRows = await db
    .select({ id: studyImages.id })
    .from(studyImages)
    .where(eq(studyImages.studyId, studyId));

  const validIds = new Set(validRows.map((r) => r.id));
  const invalidIds = [...new Set(referencedIds)].filter(
    (id) => !validIds.has(id),
  );

  if (invalidIds.length === 0) return null;

  return invalidIds.map((id) => ({
    path: 'content',
    message: `Key image "${id}" does not belong to study "${studyId}".`,
  }));
}

async function resolveConflictOrNotFound(
  studyId: string,
): Promise<Extract<MutationResult, { ok: false }>> {
  const db = getDb();
  const [current] = await db
    .select()
    .from(reports)
    .where(eq(reports.studyId, studyId))
    .limit(1);

  if (!current) {
    return {
      ok: false,
      status: 404,
      code: 'STUDY_NOT_FOUND',
      message: `Study "${studyId}" was not found.`,
    };
  }

  const latestReport = serializeReport(current);

  if (current.status === 'signed') {
    return {
      ok: false,
      status: 409,
      code: 'REPORT_SIGNED',
      message: 'Signed reports are read-only and cannot be modified.',
      latestReport,
    };
  }

  return {
    ok: false,
    status: 409,
    code: 'VERSION_CONFLICT',
    message: `This report was updated in another session (latest version ${current.version}).`,
    latestReport,
  };
}

export async function saveReportDraft(
  studyId: string,
  expectedVersion: number,
  content: ReportDocument,
): Promise<MutationResult> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(reports)
    .where(eq(reports.studyId, studyId))
    .limit(1);

  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'STUDY_NOT_FOUND',
      message: `Study "${studyId}" was not found.`,
    };
  }

  if (existing.status === 'signed') {
    return {
      ok: false,
      status: 409,
      code: 'REPORT_SIGNED',
      message: 'Signed reports are read-only and cannot be modified.',
      latestReport: serializeReport(existing),
    };
  }

  const invalidImages = await validateKeyImagesForStudy(studyId, content);
  if (invalidImages) {
    return {
      ok: false,
      status: 422,
      code: 'INVALID_KEY_IMAGE',
      message: 'One or more key images do not belong to this study.',
      details: invalidImages,
    };
  }

  const [updated] = await db
    .update(reports)
    .set({
      content,
      status: 'draft',
      version: sql`${reports.version} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(reports.studyId, studyId),
        eq(reports.version, expectedVersion),
        ne(reports.status, 'signed'),
      ),
    )
    .returning();

  if (!updated) {
    return resolveConflictOrNotFound(studyId);
  }

  return { ok: true, report: serializeReport(updated) };
}

export async function signReport(
  studyId: string,
  expectedVersion: number,
  content?: ReportDocument,
): Promise<MutationResult> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(reports)
    .where(eq(reports.studyId, studyId))
    .limit(1);

  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'STUDY_NOT_FOUND',
      message: `Study "${studyId}" was not found.`,
    };
  }

  if (existing.status === 'signed') {
    return {
      ok: false,
      status: 409,
      code: 'REPORT_SIGNED',
      message: 'Signed reports are read-only and cannot be signed again.',
      latestReport: serializeReport(existing),
    };
  }

  if (content) {
    const invalidImages = await validateKeyImagesForStudy(studyId, content);
    if (invalidImages) {
      return {
        ok: false,
        status: 422,
        code: 'INVALID_KEY_IMAGE',
        message: 'One or more key images do not belong to this study.',
        details: invalidImages,
      };
    }
  }

  const effectiveContent = content ?? existing.content;
  const compactText = extractPlainText(effectiveContent).replace(/\s+/g, '');
  if (compactText.length < MIN_SIGNED_TEXT_CHARS) {
    return {
      ok: false,
      status: 422,
      code: 'EMPTY_REPORT',
      message: 'Report must contain clinical findings before signing.',
    };
  }

  const now = new Date();
  const [signed] = await db
    .update(reports)
    .set({
      content: effectiveContent,
      status: 'signed',
      signedAt: now,
      updatedAt: now,
      version: sql`${reports.version} + 1`,
    })
    .where(
      and(
        eq(reports.studyId, studyId),
        eq(reports.version, expectedVersion),
        ne(reports.status, 'signed'),
      ),
    )
    .returning();

  if (!signed) {
    return resolveConflictOrNotFound(studyId);
  }

  return { ok: true, report: serializeReport(signed) };
}
