import { NextResponse } from 'next/server';
import {
  createRequestContext,
  finishApiException,
  finishApiRequest,
} from '@/lib/logger';
import { saveReportDraft } from '@/lib/report-service';
import {
  formatZodIssues,
  parseSafeJsonRequest,
  patchReportBodySchema,
  studyIdSchema,
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = createRequestContext('PATCH', 'reports.patch', request);
  let validatedId: string | undefined;

  try {
    const { id } = await context.params;
    const parsedId = studyIdSchema.safeParse(id);
    if (!parsedId.success) {
      const headers = finishApiRequest(ctx, {
        status: 400,
        errorCode: 'INVALID_ID',
        businessMetric: 'reports.saved',
      });
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_ID',
            message: 'Invalid study identifier.',
            details: formatZodIssues(parsedId.error),
          },
        },
        { status: 400, headers },
      );
    }

    validatedId = parsedId.data;
    const safeBody = await parseSafeJsonRequest(request);
    if (!safeBody.ok) {
      const headers = finishApiRequest(ctx, {
        status: safeBody.status,
        studyId: validatedId,
        errorCode: safeBody.code,
        businessMetric: 'reports.saved',
      });
      return NextResponse.json(
        {
          error: {
            code: safeBody.code,
            message: safeBody.message,
          },
        },
        { status: safeBody.status, headers },
      );
    }

    const parsedBody = patchReportBodySchema.safeParse(safeBody.data);
    if (!parsedBody.success) {
      const headers = finishApiRequest(ctx, {
        status: 422,
        studyId: validatedId,
        errorCode: 'VALIDATION_ERROR',
        businessMetric: 'reports.saved',
      });
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Report payload failed validation.',
            details: formatZodIssues(parsedBody.error),
          },
        },
        { status: 422, headers },
      );
    }

    const result = await saveReportDraft(
      validatedId,
      parsedBody.data.expectedVersion,
      parsedBody.data.content,
    );

    if (!result.ok) {
      const headers = finishApiRequest(ctx, {
        status: result.status,
        studyId: validatedId,
        errorCode: result.code,
        businessMetric: 'reports.saved',
      });
      return NextResponse.json(
        {
          error: {
            code: result.code,
            message: result.message,
            ...(result.details ? { details: result.details } : {}),
          },
          ...(result.latestReport ? { latestReport: result.latestReport } : {}),
        },
        { status: result.status, headers },
      );
    }

    const headers = finishApiRequest(ctx, {
      status: 200,
      studyId: validatedId,
      businessMetric: 'reports.saved',
    });
    return NextResponse.json({ report: result.report }, { status: 200, headers });
  } catch (error) {
    const headers = finishApiException(ctx, error, {
      status: 503,
      studyId: validatedId,
      errorCode: 'SAVE_FAILED',
      businessMetric: 'reports.saved',
    });
    return NextResponse.json(
      {
        error: {
          code: 'SAVE_FAILED',
          message: 'Unable to save report right now. Your draft is preserved.',
        },
      },
      { status: 503, headers },
    );
  }
}
