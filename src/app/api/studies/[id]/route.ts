import { NextResponse } from 'next/server';
import {
  createRequestContext,
  finishApiException,
  finishApiRequest,
} from '@/lib/logger';
import { getStudyDetail } from '@/lib/report-service';
import { formatZodIssues, studyIdSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = createRequestContext('GET', 'studies.detail', request);
  let validatedId: string | undefined;

  try {
    const { id } = await context.params;
    const parsedId = studyIdSchema.safeParse(id);

    if (!parsedId.success) {
      const headers = finishApiRequest(ctx, {
        status: 400,
        errorCode: 'INVALID_ID',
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
    const detail = await getStudyDetail(validatedId);
    if (!detail) {
      const headers = finishApiRequest(ctx, {
        status: 404,
        studyId: validatedId,
        errorCode: 'STUDY_NOT_FOUND',
      });
      return NextResponse.json(
        {
          error: {
            code: 'STUDY_NOT_FOUND',
            message: `Study "${validatedId}" was not found.`,
          },
        },
        { status: 404, headers },
      );
    }

    const headers = finishApiRequest(ctx, {
      status: 200,
      studyId: validatedId,
    });
    return NextResponse.json(detail, { status: 200, headers });
  } catch (error) {
    const headers = finishApiException(ctx, error, {
      status: 503,
      studyId: validatedId,
      errorCode: 'DATABASE_UNAVAILABLE',
    });
    return NextResponse.json(
      {
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Unable to load study right now. Please try again.',
        },
      },
      { status: 503, headers },
    );
  }
}
