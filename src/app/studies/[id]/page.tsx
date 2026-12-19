import { ReportWorkspace } from '@/components/workspace/ReportWorkspace';

export default async function StudyReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReportWorkspace studyId={id} />;
}
