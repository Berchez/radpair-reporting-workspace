import { describe, expect, it } from 'vitest';
import {
  applyReportSyncToStudies,
  buildWorklistQueryString,
  computeStatusCounts,
  filterStudiesLocally,
  getNextSelectedIndex,
  parseWorklistSearchParams,
  sortStudies,
} from '@/components/worklist/WorklistView/worklistView.utils';
import {
  canOverwriteConflict,
  getConflictHeadline,
} from '@/components/workspace/ConflictBanner/conflictBanner.utils';
import {
  getClinicalCategoryLabel,
  partitionClinicalChecks,
} from '@/components/workspace/LateralityPopover';
import {
  findInitialCursorPos,
  normalizeTipTapDocument,
} from '@/components/editor/ReportEditor/reportEditor.utils';
import {
  CONFIRMED_CHECKS_STORAGE_KEY,
  readConfirmedCheckSignatures,
  writeConfirmedCheckSignatures,
} from '@/components/workspace/ReportWorkspace/reportWorkspace.utils';
import { reportDocumentSchema } from '@/lib/validation';
import type { StudyListItem } from '@/lib/types';

const SAMPLE_STUDIES: StudyListItem[] = [
  {
    id: 'study-01',
    accessionNumber: 'ACC-2026-0101',
    patientName: 'Elena Vance',
    patientMrn: 'MRN-402819',
    patientAge: 42,
    patientSex: 'F',
    modality: 'MRI',
    bodyPart: 'Right Knee',
    laterality: 'right',
    description: 'MRI Right Knee without contrast',
    clinicalIndication: 'Knee pain',
    studyDate: '2026-12-18T14:10:00Z',
    imageCount: 4,
    previewImages: [],
    reportStatus: 'draft',
    reportVersion: 2,
    reportUpdatedAt: '2026-12-18T15:02:00Z',
    reportSignedAt: null,
  },
  {
    id: 'study-02',
    accessionNumber: 'ACC-2026-0102',
    patientName: 'Marcus Reid',
    patientMrn: 'MRN-518204',
    patientAge: 58,
    patientSex: 'M',
    modality: 'XR',
    bodyPart: 'Chest',
    laterality: 'none',
    description: 'XR Chest 2 Views',
    clinicalIndication: 'Cough',
    studyDate: '2026-12-18T14:45:00Z',
    imageCount: 3,
    previewImages: [],
    reportStatus: 'unread',
    reportVersion: 1,
    reportUpdatedAt: '2026-12-18T14:45:00Z',
    reportSignedAt: null,
  },
  {
    id: 'study-06',
    accessionNumber: 'ACC-2026-0106',
    patientName: 'Carlos Mendoza',
    patientMrn: 'MRN-339128',
    patientAge: 47,
    patientSex: 'M',
    modality: 'MRI',
    bodyPart: 'Lumbar Spine',
    laterality: 'none',
    description: 'MRI Lumbar Spine without contrast',
    clinicalIndication: 'Back pain',
    studyDate: '2026-12-18T09:15:00Z',
    imageCount: 4,
    previewImages: [],
    reportStatus: 'signed',
    reportVersion: 4,
    reportUpdatedAt: '2026-12-18T10:42:00Z',
    reportSignedAt: '2026-12-18T10:42:00Z',
  },
];

describe('component pure utility modules', () => {
  it('computes worklist counts, filtering, and bounded keyboard row movement', () => {
    expect(computeStatusCounts(SAMPLE_STUDIES)).toEqual({
      all: 3,
      unread: 1,
      draft: 1,
      signed: 1,
    });
    expect(filterStudiesLocally(SAMPLE_STUDIES, 'draft', '')).toHaveLength(1);
    expect(filterStudiesLocally(SAMPLE_STUDIES, 'all', 'ACC-2026-0106')).toHaveLength(1);
    expect(getNextSelectedIndex(0, -1, 3)).toBe(0);
    expect(getNextSelectedIndex(2, 1, 3)).toBe(2);
    expect(getNextSelectedIndex(0, 1, 0)).toBe(-1);
  });

  it('disables conflict overwrite when latest server report is signed', () => {
    expect(canOverwriteConflict('draft')).toBe(true);
    expect(canOverwriteConflict('signed')).toBe(false);
    expect(getConflictHeadline('signed', 5)).toContain('signed in another tab');
    expect(getConflictHeadline('draft', 3)).toContain('updated in another tab');
  });

  it('normalizes TipTap JSON stripping extra attrs/unsupported marks into valid server schema', () => {
    const rawFromTipTap = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1, textAlign: 'left' },
          content: [
            {
              type: 'text',
              text: 'Findings',
              marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'https://bad' } }],
            },
          ],
        },
        {
          type: 'orderedList',
          attrs: { start: 1, type: null },
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Normal lungs.' }] }],
            },
          ],
        },
        {
          type: 'keyImage',
          attrs: { imageId: 'img-02-1', caption: 'PA chest view.' },
        },
      ],
    };

    const normalized = normalizeTipTapDocument(rawFromTipTap);
    const validation = reportDocumentSchema.safeParse(normalized);
    expect(validation.success).toBe(true);
  });

  it('hoists any keyImage found inside a list item instead of silently dropping it', () => {
    const rawWithNestedImage = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'List finding' }],
                },
                {
                  type: 'keyImage',
                  attrs: { imageId: 'img-02-1', caption: 'Preserved figure' },
                },
              ],
            },
          ],
        },
      ],
    };

    const normalized = normalizeTipTapDocument(rawWithNestedImage);
    expect(
      normalized.content.some(
        (b) => b.type === 'keyImage' && b.attrs.imageId === 'img-02-1',
      ),
    ).toBe(true);
    expect(reportDocumentSchema.safeParse(normalized).success).toBe(true);
  });

  it('places initial keyboard cursor inside empty Findings paragraph for template studies and at end for populated drafts', () => {
    const templateChildren = [
      { type: { name: 'heading' }, textContent: 'Clinical indication', content: { size: 19 }, nodeSize: 21 },
      { type: { name: 'paragraph' }, textContent: 'Ankle pain.', content: { size: 11 }, nodeSize: 13 },
      { type: { name: 'heading' }, textContent: 'Findings', content: { size: 8 }, nodeSize: 10 },
      { type: { name: 'paragraph' }, textContent: '', content: { size: 0 }, nodeSize: 2 },
      { type: { name: 'heading' }, textContent: 'Impression', content: { size: 10 }, nodeSize: 12 },
      { type: { name: 'paragraph' }, textContent: '', content: { size: 0 }, nodeSize: 2 },
    ];
    const templateDoc = {
      childCount: templateChildren.length,
      child: (i: number) => templateChildren[i]!,
    };
    // Offset of empty Findings paragraph is 21 + 13 + 10 = 44; cursor inside it is 45
    expect(findInitialCursorPos(templateDoc)).toBe(45);

    const draftChildren = [
      { type: { name: 'heading' }, textContent: 'Findings', content: { size: 8 }, nodeSize: 10 },
      { type: { name: 'paragraph' }, textContent: 'Meniscal tear.', content: { size: 14 }, nodeSize: 16 },
    ];
    const draftDoc = {
      childCount: draftChildren.length,
      child: (i: number) => draftChildren[i]!,
    };
    expect(findInitialCursorPos(draftDoc)).toBe('end');
  });

  it('parses, serializes, sorts, and applies cross-tab report sync cleanly on worklist items', () => {
    // Valid URL search params
    expect(
      parseWorklistSearchParams(new URLSearchParams('status=draft&q=Knee&sort=accession')),
    ).toEqual({
      status: 'draft',
      query: 'Knee',
      sort: 'accession',
    });

    // Invalid status/sort fall back safely and overly long queries are clamped to 100 chars
    const invalid = parseWorklistSearchParams(
      new URLSearchParams(`status=bogus&sort=weird&q=${'x'.repeat(140)}`),
    );
    expect(invalid.status).toBe('all');
    expect(invalid.sort).toBe('priority');
    expect(invalid.query).toHaveLength(100);

    // Default state serializes to empty query string; non-defaults serialize cleanly
    expect(
      buildWorklistQueryString({ status: 'all', query: '   ', sort: 'priority' }),
    ).toBe('');
    expect(
      buildWorklistQueryString({ status: 'unread', query: ' Chest ', sort: 'updated' }),
    ).toBe('status=unread&q=Chest&sort=updated');

    // Sorting modes
    expect(sortStudies(SAMPLE_STUDIES, 'priority').map((s) => s.id)).toEqual([
      'study-02',
      'study-01',
      'study-06',
    ]);
    expect(sortStudies(SAMPLE_STUDIES, 'updated').map((s) => s.id)).toEqual([
      'study-01',
      'study-02',
      'study-06',
    ]);
    expect(sortStudies(SAMPLE_STUDIES, 'accession').map((s) => s.id)).toEqual([
      'study-01',
      'study-02',
      'study-06',
    ]);

    // Cross-tab BroadcastChannel sync updates matching study only when version >= current
    const synced = applyReportSyncToStudies(SAMPLE_STUDIES, 'study-02', {
      id: 'rep-02',
      studyId: 'study-02',
      status: 'signed',
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      version: 3,
      signedAt: '2026-12-19T12:00:00Z',
      updatedAt: '2026-12-19T12:00:00Z',
    });
    expect(synced.find((s) => s.id === 'study-02')?.reportStatus).toBe('signed');
    expect(synced.find((s) => s.id === 'study-02')?.reportVersion).toBe(3);

    // Older version message is ignored (never regresses newer worklist state)
    const staleIgnored = applyReportSyncToStudies(synced, 'study-02', {
      id: 'rep-02',
      studyId: 'study-02',
      status: 'draft',
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      version: 2,
      signedAt: null,
      updatedAt: '2026-12-19T11:00:00Z',
    });
    expect(staleIgnored.find((s) => s.id === 'study-02')?.reportStatus).toBe('signed');
  });

  it('partitions clinical checks into active verify, review notes, and confirmed items', () => {
    const sampleChecks = [
      {
        id: 'anatomy-findings-knee',
        signature: 'sig-1',
        category: 'anatomy' as const,
        severity: 'verify' as const,
        title: 'Verify anatomy in Findings',
        detail: 'Study is Brain, but Findings mention knee.',
        section: 'Findings',
        matchedTerm: 'knee',
        blockIndex: 3,
      },
      {
        id: 'empty-impression',
        signature: 'sig-2',
        category: 'completeness' as const,
        severity: 'note' as const,
        title: 'Impression section is empty',
        detail: 'Consider adding a conclusion.',
        section: 'Impression',
        matchedTerm: 'Impression',
        blockIndex: 4,
      },
    ];

    expect(getClinicalCategoryLabel('anatomy')).toBe('Anatomy');
    expect(getClinicalCategoryLabel('sex_anatomy')).toBe('Patient anatomy');

    const unconfirmed = partitionClinicalChecks(sampleChecks, new Set());
    expect(unconfirmed.activeVerify).toHaveLength(1);
    expect(unconfirmed.activeNotes).toHaveLength(1);
    expect(unconfirmed.confirmed).toHaveLength(0);

    const confirmed = partitionClinicalChecks(sampleChecks, new Set(['sig-1']));
    expect(confirmed.activeVerify).toHaveLength(0);
    expect(confirmed.activeNotes).toHaveLength(1);
    expect(confirmed.confirmed).toHaveLength(1);
  });

  it('persists and clears confirmed check signatures safely per studyId', () => {
    const store = new Map<string, string>();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      },
    });

    try {
      expect(readConfirmedCheckSignatures('study-01')).toEqual([]);
      writeConfirmedCheckSignatures('study-01', ['sig-a', 'sig-b']);
      expect(readConfirmedCheckSignatures('study-01')).toEqual([
        'sig-a',
        'sig-b',
      ]);
      expect(readConfirmedCheckSignatures('study-02')).toEqual([]);

      writeConfirmedCheckSignatures('study-01', []);
      expect(readConfirmedCheckSignatures('study-01')).toEqual([]);
      expect(store.get(CONFIRMED_CHECKS_STORAGE_KEY)).toBe('{}');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });
});
