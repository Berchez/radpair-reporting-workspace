import type { ReportRecord } from '@/lib/types';

export const REPORT_SYNC_CHANNEL = 'radpair-report-sync';

export interface ReportSyncMessage {
  type: 'report-updated';
  studyId: string;
  senderId: string;
  report: ReportRecord;
}
