import { NextResponse } from 'next/server';
import {
  createRequestContext,
  finishApiException,
  finishApiRequest,
} from '@/lib/logger';
import { listStudies } from '@/lib/report-service';
import { formatZodIssues, listStudiesQuerySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ctx = createRequestContext('GET', 'studies.list', request);
  try {
    const url = new URL(request.url);
    const parsed = listStudiesQuerySchema.safeParse({
      status: url.searchParams.get('status') ?? 'all',
      q: url.searchParams.get('q') ?? '',
    });

    if (!parsed.success) {
      const headers = finishApiRequest(ctx, {
        status: 400,
        errorCode: 'INVALID_QUERY',
      });
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_QUERY',
            message: 'Invalid query parameters.',
            details: formatZodIssues(parsed.error),
          },
        },
        { status: 400, headers },
      );
    }

    const studies = await listStudies(parsed.data);
    const headers = finishApiRequest(ctx, { status: 200 });
    return NextResponse.json({ studies }, { status: 200, headers });
  } catch (error) {
    const headers = finishApiException(ctx, error, {
      status: 503,
      errorCode: 'DATABASE_UNAVAILABLE',
    });
    return NextResponse.json(
      {
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Unable to load studies right now. Please try again.',
        },
      },
      { status: 503, headers },
    );
  }
}
