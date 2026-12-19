import type {
  ApiErrorDetail,
  ApiErrorPayload,
  ReportDocument,
  ReportRecord,
  ReportStatus,
  StudyDetailResponse,
  StudyListItem,
} from '@/lib/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorDetail[];
  readonly latestReport?: ReportRecord;
  readonly isNetworkError: boolean;

  constructor(options: {
    status: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    latestReport?: ReportRecord;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.latestReport = options.latestReport;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  try {
    const payload = (await response.json()) as Partial<ApiErrorPayload>;
    if (payload?.error?.message) {
      return new ApiClientError({
        status: response.status,
        code: payload.error.code ?? `HTTP_${response.status}`,
        message: payload.error.message,
        details: payload.error.details,
        latestReport: payload.latestReport,
      });
    }
  } catch {
    // Response was not JSON (e.g., proxy 502/503)
  }

  return new ApiClientError({
    status: response.status,
    code: `HTTP_${response.status}`,
    message:
      response.status >= 500
        ? 'The server could not complete the request. Your draft is preserved.'
        : `Request failed with status ${response.status}.`,
  });
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      cache: 'no-store',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Connection lost. Check your network and retry.',
      isNetworkError: true,
    });
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as T;
}

export async function fetchStudies(params?: {
  status?: 'all' | ReportStatus;
  q?: string;
  signal?: AbortSignal;
}): Promise<StudyListItem[]> {
  const search = new URLSearchParams();
  if (params?.status && params.status !== 'all') {
    search.set('status', params.status);
  }
  if (params?.q && params.q.trim()) {
    search.set('q', params.q.trim());
  }
  const qs = search.toString();
  const url = qs ? `/api/studies?${qs}` : '/api/studies';
  const data = await requestJson<{ studies: StudyListItem[] }>(url, {
    signal: params?.signal,
  });
  return data.studies;
}

export async function fetchStudyDetail(
  studyId: string,
  signal?: AbortSignal,
): Promise<StudyDetailResponse> {
  return requestJson<StudyDetailResponse>(
    `/api/studies/${encodeURIComponent(studyId)}`,
    { signal },
  );
}

export async function saveStudyReport(
  studyId: string,
  payload: { expectedVersion: number; content: ReportDocument },
): Promise<ReportRecord> {
  const data = await requestJson<{ report: ReportRecord }>(
    `/api/studies/${encodeURIComponent(studyId)}/report`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return data.report;
}

export async function fetchHealthStatus(
  signal?: AbortSignal,
): Promise<{ status: string; database: string }> {
  return requestJson<{ status: string; database: string }>('/api/health', {
    signal,
  });
}

export async function signStudyReport(
  studyId: string,
  payload: { expectedVersion: number; content?: ReportDocument },
): Promise<ReportRecord> {
  const data = await requestJson<{ report: ReportRecord }>(
    `/api/studies/${encodeURIComponent(studyId)}/report/sign`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return data.report;
}
