import { NextResponse } from 'next/server';
import {
  createRequestContext,
  finishApiException,
  finishApiRequest,
} from '@/lib/logger';
import { checkDatabaseHealth } from '@/lib/report-service';

export const dynamic = 'force-dynamic';

export async function GET(request?: Request) {
  const ctx = createRequestContext('GET', 'health', request);
  try {
    const connected = await checkDatabaseHealth();
    if (!connected) {
      const headers = finishApiRequest(ctx, {
        status: 503,
        errorCode: 'DATABASE_DISCONNECTED',
      });
      return NextResponse.json(
        {
          status: 'error',
          database: 'disconnected',
        },
        { status: 503, headers },
      );
    }

    const headers = finishApiRequest(ctx, { status: 200 });
    return NextResponse.json(
      { status: 'ok', database: 'connected' },
      { status: 200, headers },
    );
  } catch (error) {
    const headers = finishApiException(ctx, error, {
      status: 503,
      errorCode: 'DATABASE_DISCONNECTED',
    });
    return NextResponse.json(
      {
        status: 'error',
        database: 'disconnected',
      },
      { status: 503, headers },
    );
  }
}
