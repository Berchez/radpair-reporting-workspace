import { describe, expect, it, vi } from 'vitest';
import {
  createRequestContext,
  finishApiException,
  finishApiRequest,
  resolveRequestId,
} from '@/lib/logger';

describe('API operational logger & observability headers', () => {
  it('honors safe incoming x-request-id headers and generates a fresh UUID on invalid ones', () => {
    const validReq = new Request('http://localhost/api/studies', {
      headers: { 'x-request-id': 'trace_abc-123.45' },
    });
    expect(resolveRequestId(validReq)).toBe('trace_abc-123.45');

    const unsafeReq = new Request('http://localhost/api/studies', {
      headers: { 'x-request-id': 'bad header with spaces & $symbols!' },
    });
    const generated = resolveRequestId(unsafeReq);
    expect(generated).not.toBe('bad header with spaces & $symbols!');
    expect(generated.length).toBeGreaterThanOrEqual(8);
  });

  it('returns Cache-Control, x-request-id, and Server-Timing headers and emits PHI-safe JSON on warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const ctx = createRequestContext(
        'PATCH',
        'reports.patch',
        new Request('http://localhost/api/studies/study-01/report', {
          headers: { 'x-request-id': 'req-test-409' },
        }),
      );

      const headers = finishApiRequest(ctx, {
        status: 409,
        studyId: 'study-01',
        errorCode: 'VERSION_CONFLICT',
        businessMetric: 'reports.saved',
      });

      expect(headers['Cache-Control']).toBe('no-store');
      expect(headers['x-request-id']).toBe('req-test-409');
      expect(headers['Server-Timing']).toMatch(/^app;dur=\d+\.\d$/);

      expect(warnSpy).toHaveBeenCalledTimes(1);
      const payload = JSON.parse(String(warnSpy.mock.calls[0]?.[0])) as Record<
        string,
        unknown
      >;
      expect(payload).toMatchObject({
        level: 'warn',
        requestId: 'req-test-409',
        method: 'PATCH',
        route: 'reports.patch',
        studyId: 'study-01',
        status: 409,
        errorCode: 'VERSION_CONFLICT',
      });
      expect(payload).not.toHaveProperty('content');
      expect(payload).not.toHaveProperty('patientName');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('logs structured JSON errors with truncated message on unexpected exceptions', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const ctx = createRequestContext('POST', 'reports.sign');
      const headers = finishApiException(
        ctx,
        new Error('Connection refused: ' + 'x'.repeat(300)),
        {
          status: 503,
          studyId: 'study-02',
          errorCode: 'SIGN_FAILED',
          businessMetric: 'reports.signed',
        },
      );

      expect(headers['x-request-id']).toBe(ctx.requestId);
      expect(headers['Server-Timing']).toMatch(/^app;dur=\d+\.\d$/);
      expect(errorSpy).toHaveBeenCalledTimes(1);

      const payload = JSON.parse(String(errorSpy.mock.calls[0]?.[0])) as Record<
        string,
        unknown
      >;
      expect(payload.level).toBe('error');
      expect(payload.errorCode).toBe('SIGN_FAILED');
      expect(payload.errorName).toBe('Error');
      expect(String(payload.errorMessage).length).toBeLessThanOrEqual(200);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
