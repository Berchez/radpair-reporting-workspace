import { NextResponse } from 'next/server';
import { listStudies } from '@/lib/report-service';
import { formatZodIssues, listStudiesQuerySchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = listStudiesQuerySchema.safeParse({
      status: url.searchParams.get('status') ?? 'all',
      q: url.searchParams.get('q') ?? '',
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_QUERY',
            message: 'Invalid query parameters.',
            details: formatZodIssues(parsed.error),
          },
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const studies = await listStudies(parsed.data);
    return NextResponse.json(
      { studies },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[GET /api/studies] unexpected error:', error);
    return NextResponse.json(
      {
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Unable to load studies right now. Please try again.',
        },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
