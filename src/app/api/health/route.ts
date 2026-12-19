import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/report-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const connected = await checkDatabaseHealth();
  if (!connected) {
    return NextResponse.json(
      {
        status: 'error',
        database: 'disconnected',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return NextResponse.json(
    { status: 'ok', database: 'connected' },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
