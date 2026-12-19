import type { ReportDocument, ReportInlineNode } from '@/lib/types';
import { extractKeyImageIds } from '@/lib/validation';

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

function inlineText(nodes: ReportInlineNode[] | undefined): string {
  if (!nodes) return '';
  return nodes
    .map((n) => (n.type === 'text' ? n.text : '\n'))
    .join('')
    .trim();
}

function toNormalizedLines(doc: ReportDocument): string[] {
  const lines: string[] = [];

  for (const block of doc.content) {
    if (block.type === 'heading' || block.type === 'paragraph') {
      const text = inlineText(block.content);
      if (text) lines.push(text);
    } else if (block.type === 'keyImage') {
      const cap = block.attrs.caption.trim() || '(no caption)';
      lines.push(`[Key image ${block.attrs.imageId}] ${cap}`);
    } else if (block.type === 'bulletList' || block.type === 'orderedList') {
      for (const item of block.content) {
        for (const child of item.content) {
          if (child.type === 'paragraph') {
            const text = inlineText(child.content);
            if (text) lines.push(text);
          } else if (
            child.type === 'bulletList' ||
            child.type === 'orderedList'
          ) {
            for (const nestedItem of child.content) {
              for (const nestedParagraph of nestedItem.content) {
                if (nestedParagraph.type === 'paragraph') {
                  const text = inlineText(nestedParagraph.content);
                  if (text) lines.push(text);
                }
              }
            }
          }
        }
      }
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
