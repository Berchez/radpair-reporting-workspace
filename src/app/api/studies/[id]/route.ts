import { NextResponse } from 'next/server';
import { getStudyDetail } from '@/lib/report-service';
import { formatZodIssues, studyIdSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsedId = studyIdSchema.safeParse(id);

    if (!parsedId.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_ID',
            message: 'Invalid study identifier.',
            details: formatZodIssues(parsedId.error),
          },
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const detail = await getStudyDetail(parsedId.data);
    if (!detail) {
      return NextResponse.json(
        {
          error: {
            code: 'STUDY_NOT_FOUND',
            message: `Study "${parsedId.data}" was not found.`,
          },
        },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(detail, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('[GET /api/studies/[id]] unexpected error:', error);
    return NextResponse.json(
      {
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Unable to load study right now. Please try again.',
        },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
