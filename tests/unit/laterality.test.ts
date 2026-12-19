import { describe, expect, it } from 'vitest';
import { checkLaterality } from '@/lib/laterality';
import type { ReportDocument } from '@/lib/types';

function makeDoc(sections: {
  indication?: string;
  findings?: string;
  impression?: string;
  captions?: string[];
}): ReportDocument {
  const content: ReportDocument['content'] = [];

  if (sections.indication !== undefined) {
    content.push(
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Clinical indication' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: sections.indication }],
      },
    );
  }

  if (sections.findings !== undefined) {
    content.push(
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Findings' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: sections.findings }],
      },
    );
  }

  if (sections.captions) {
    sections.captions.forEach((caption, idx) => {
      content.push({
        type: 'keyImage',
        attrs: { imageId: `img-01-${idx + 1}`, caption },
      });
    });
  }

  if (sections.impression !== undefined) {
    content.push(
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Impression' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: sections.impression }],
      },
    );
  }

  return { type: 'doc', content };
}

describe('checkLaterality', () => {
  it('flags study_mismatch when a right-sided study mentions left in Impression', () => {
    const doc = makeDoc({
      findings: 'Oblique tear of the right medial meniscus.',
      impression: 'Posterior horn tear of the left medial meniscus.',
    });

    const issues = checkLaterality(
      {
        laterality: 'right',
        bodyPart: 'Right Knee',
        description: 'MRI Right Knee without contrast',
      },
      doc,
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      kind: 'study_mismatch',
      section: 'Impression',
      expectedSide: 'right',
      matchedTerm: 'left',
    });
  });

  it('flags section_contradiction on non-lateral studies when Findings say right and Impression says left', () => {
    const doc = makeDoc({
      findings:
        'Patchy airspace opacity in the right lower lobe. No left pleural effusion.',
      impression: 'Left lower lobe pneumonia.',
    });

    const issues = checkLaterality(
      {
        laterality: 'none',
        bodyPart: 'Chest',
        description: 'XR Chest 2 Views',
      },
      doc,
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      kind: 'section_contradiction',
      section: 'Impression',
      expectedSide: 'right',
      matchedTerm: 'left',
    });
  });

  it('flags caption_mismatch when a key image caption names the opposite side of a unilateral study', () => {
    const doc = makeDoc({
      findings: 'Mild left AC joint osteoarthritis.',
      captions: ['AP view showing right rotator cuff calcification.'],
      impression: 'Mild left acromioclavicular osteoarthritis.',
    });

    const issues = checkLaterality(
      {
        laterality: 'left',
        bodyPart: 'Left Shoulder',
        description: 'XR Left Shoulder 3 Views',
      },
      doc,
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      kind: 'caption_mismatch',
      expectedSide: 'left',
      matchedTerm: 'right',
    });
  });

  it('does not flag legitimate clinical comparison or negated normal contralateral phrases', () => {
    const doc = makeDoc({
      findings:
        'Right medial meniscus tear. Compared with contralateral left knee radiograph, alignment is symmetric.',
      impression: 'Right medial meniscus tear.',
    });

    const issues = checkLaterality(
      {
        laterality: 'right',
        bodyPart: 'Right Knee',
        description: 'MRI Right Knee without contrast',
      },
      doc,
    );

    expect(issues).toEqual([]);
  });

  it('returns empty list when unilateral study and report are completely consistent', () => {
    const doc = makeDoc({
      findings: 'Normal left hip alignment without osteonecrosis.',
      captions: ['Coronal T1 of left femoral head.'],
      impression: 'Unremarkable left hip MRI.',
    });

    const issues = checkLaterality(
      {
        laterality: 'left',
        bodyPart: 'Left Hip',
        description: 'MRI Left Hip without contrast',
      },
      doc,
    );

    expect(issues).toEqual([]);
  });
});
