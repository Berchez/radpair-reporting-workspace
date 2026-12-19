import type { ReportDocument } from '@/lib/types';
import { extractKeyImageIds, extractPlainText } from '@/lib/validation';

export interface DiffLine {
  status: 'unchanged' | 'local_only' | 'server_only';
  text: string;
}

export interface ReportComparisonSummary {
  hasDifferences: boolean;
  localKeyImageCount: number;
  serverKeyImageCount: number;
  lines: DiffLine[];
}

function toNormalizedLines(doc: ReportDocument): string[] {
  const lines = extractPlainText(doc)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  for (const block of doc.content) {
    if (block.type === 'keyImage') {
      const cap = block.attrs.caption.trim() || '(no caption)';
      lines.push(`[Key image ${block.attrs.imageId}] ${cap}`);
    }
  }

  return lines;
}

export function buildReportComparison(
  localDoc: ReportDocument,
  serverDoc: ReportDocument,
): ReportComparisonSummary {
  const localLines = toNormalizedLines(localDoc);
  const serverLines = toNormalizedLines(serverDoc);
  const localKeyImageCount = extractKeyImageIds(localDoc).length;
  const serverKeyImageCount = extractKeyImageIds(serverDoc).length;

  const m = localLines.length;
  const n = serverLines.length;

  // Standard LCS table for concise, readable paragraph-level diff
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (localLines[i] === serverLines[j]) {
        dp[i]![j] = (dp[i + 1]?.[j + 1] ?? 0) + 1;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]?.[j] ?? 0, dp[i]?.[j + 1] ?? 0);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (localLines[i] === serverLines[j]) {
      lines.push({ status: 'unchanged', text: localLines[i]! });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      lines.push({ status: 'local_only', text: localLines[i]! });
      i += 1;
    } else {
      lines.push({ status: 'server_only', text: serverLines[j]! });
      j += 1;
    }
  }

  while (i < m) {
    lines.push({ status: 'local_only', text: localLines[i]! });
    i += 1;
  }
  while (j < n) {
    lines.push({ status: 'server_only', text: serverLines[j]! });
    j += 1;
  }

  const hasDifferences =
    lines.some((line) => line.status !== 'unchanged') ||
    localKeyImageCount !== serverKeyImageCount;

  return {
    hasDifferences,
    localKeyImageCount,
    serverKeyImageCount,
    lines,
  };
}
