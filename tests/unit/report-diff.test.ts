import { describe, expect, it } from 'vitest';
import { buildReportComparison } from '@/lib/report-diff';
import type { ReportDocument } from '@/lib/types';

const BASE_DOC: ReportDocument = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Findings' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Clear lungs bilaterally.' }],
    },
    {
      type: 'keyImage',
      attrs: { imageId: 'img-02-1', caption: 'PA chest view.' },
    },
  ],
};

const UPDATED_DOC: ReportDocument = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Findings' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Right lower lobe opacity.' }],
    },
    {
      type: 'keyImage',
      attrs: { imageId: 'img-02-1', caption: 'PA chest view showing RLL opacity.' },
    },
    {
      type: 'keyImage',
      attrs: { imageId: 'img-02-2', caption: 'Lateral confirmation.' },
    },
  ],
};

describe('buildReportComparison', () => {
  it('computes line-level differences and key image summary changes', () => {
    const comparison = buildReportComparison(BASE_DOC, UPDATED_DOC);

    expect(comparison.localKeyImageCount).toBe(1);
    expect(comparison.serverKeyImageCount).toBe(2);
    expect(comparison.lines.some((l) => l.status === 'unchanged' && l.text === 'Findings')).toBe(true);
    expect(comparison.lines.some((l) => l.status === 'local_only' && l.text === 'Clear lungs bilaterally.')).toBe(true);
    expect(comparison.lines.some((l) => l.status === 'server_only' && l.text === 'Right lower lobe opacity.')).toBe(true);
  });

  it('marks identical documents as unchanged', () => {
    const comparison = buildReportComparison(BASE_DOC, BASE_DOC);
    expect(comparison.hasDifferences).toBe(false);
  });
});
