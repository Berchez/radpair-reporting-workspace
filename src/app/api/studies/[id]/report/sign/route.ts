import { NextResponse } from 'next/server';
import { signReport } from '@/lib/report-service';
import {
  formatZodIssues,
  parseSafeJsonRequest,
  signReportBodySchema,
  studyIdSchema,
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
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

    const safeBody = await parseSafeJsonRequest(request);
    if (!safeBody.ok) {
      return NextResponse.json(
        {
          error: {
            code: safeBody.code,
            message: safeBody.message,
          },
        },
        { status: safeBody.status, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const parsedBody = signReportBodySchema.safeParse(safeBody.data);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Sign request payload failed validation.',
            details: formatZodIssues(parsedBody.error),
          },
        },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const result = await signReport(
      parsedId.data,
      parsedBody.data.expectedVersion,
      parsedBody.data.content,
    );

    if (!result.ok) {
      return NextResponse.json(
        {
          error: {
            code: result.code,
            message: result.message,
            ...(result.details ? { details: result.details } : {}),
          },
          ...(result.latestReport ? { latestReport: result.latestReport } : {}),
        },
        { status: result.status, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { report: result.report },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[POST /api/studies/[id]/report/sign] unexpected error:', error);
    return NextResponse.json(
      {
        error: {
          code: 'SIGN_FAILED',
          message: 'Unable to sign report right now. Please try again.',
        },
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
