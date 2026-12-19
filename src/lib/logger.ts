import { metric } from '@vercel/functions';

export type ApiRouteTag =
  | 'health'
  | 'studies.list'
  | 'studies.detail'
  | 'reports.patch'
  | 'reports.sign';

export type BusinessMetricName = 'reports.saved' | 'reports.signed';

export interface RequestLogContext {
  requestId: string;
  method: string;
  route: ApiRouteTag;
  startedAt: number;
}

export interface ApiLogMeta {
  status: number;
  studyId?: string;
  errorCode?: string;
  businessMetric?: BusinessMetricName;
}

const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{4,64}$/;

export function resolveRequestId(request?: Request): string {
  const incoming = request?.headers.get('x-request-id')?.trim();
  if (incoming && VALID_REQUEST_ID.test(incoming)) {
    return incoming;
  }
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createRequestContext(
  method: string,
  route: ApiRouteTag,
  request?: Request,
): RequestLogContext {
  return {
    requestId: resolveRequestId(request),
    method,
    route,
    startedAt: performance.now(),
  };
}

function classifyOutcome(status: number): string {
  if (status >= 200 && status < 300) return 'ok';
  if (status === 409) return 'conflict';
  if (status >= 400 && status < 500) return 'client_error';
  return 'server_error';
}

export function buildApiResponseHeaders(
  ctx: RequestLogContext,
  durationMs: number,
): Record<string, string> {
  return {
    'Cache-Control': 'no-store',
    'x-request-id': ctx.requestId,
    'Server-Timing': `app;dur=${durationMs.toFixed(1)}`,
  };
}

function emitCustomMetrics(
  ctx: RequestLogContext,
  durationMs: number,
  meta: ApiLogMeta,
): void {
  if (ctx.route === 'health') return;
  const outcome = classifyOutcome(meta.status);
  try {
    metric('api.request.duration_ms', Math.round(durationMs * 10) / 10, {
      route: ctx.route,
      outcome,
    });
    if (meta.businessMetric) {
      metric(meta.businessMetric, 1, { outcome });
    }
  } catch {
    // Custom metrics are best-effort and must never fail a request
  }
}

/**
 * Logs strictly PHI-safe operational metadata (never clinical text, captions, or patient names)
 * and returns standardized observability response headers.
 */
export function finishApiRequest(
  ctx: RequestLogContext,
  meta: ApiLogMeta,
): Record<string, string> {
  const durationMs = Math.max(0, performance.now() - ctx.startedAt);
  const level =
    meta.status >= 500 ? 'error' : meta.status >= 400 ? 'warn' : 'info';

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    requestId: ctx.requestId,
    method: ctx.method,
    route: ctx.route,
    status: meta.status,
    durationMs: Math.round(durationMs * 10) / 10,
  };
  if (meta.studyId) entry.studyId = meta.studyId;
  if (meta.errorCode) entry.errorCode = meta.errorCode;

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else if (process.env.NODE_ENV !== 'test') {
    console.info(line);
  }

  emitCustomMetrics(ctx, durationMs, meta);
  return buildApiResponseHeaders(ctx, durationMs);
}

export function finishApiException(
  ctx: RequestLogContext,
  error: unknown,
  meta: ApiLogMeta,
): Record<string, string> {
  const durationMs = Math.max(0, performance.now() - ctx.startedAt);
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  const rawMessage =
    error instanceof Error ? error.message : 'Unexpected server error';

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level: 'error',
    requestId: ctx.requestId,
    method: ctx.method,
    route: ctx.route,
    status: meta.status,
    durationMs: Math.round(durationMs * 10) / 10,
    errorCode: meta.errorCode ?? 'INTERNAL_ERROR',
    errorName,
    errorMessage: rawMessage.slice(0, 200),
  };
  if (meta.studyId) entry.studyId = meta.studyId;

  console.error(JSON.stringify(entry));
  emitCustomMetrics(ctx, durationMs, meta);
  return buildApiResponseHeaders(ctx, durationMs);
}
