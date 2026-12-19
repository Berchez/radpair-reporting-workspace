import { describe, expect, it } from 'vitest';
import { runClinicalChecks } from '@/lib/clinical-checks';
import { SEED_STUDIES } from '@/db/seed';
import type {
  Modality,
  PatientSex,
  ReportDocument,
  StudyLaterality,
} from '@/lib/types';

function makeStudy(
  overrides: Partial<{
    laterality: StudyLaterality;
    bodyPart: string;
    description: string;
    modality: Modality;
    patientSex: PatientSex;
    patientAge: number;
  }> = {},
) {
  return {
    laterality: 'none' as StudyLaterality,
    bodyPart: 'Brain',
    description: 'MRI Brain without contrast',
    modality: 'MRI' as Modality,
    patientSex: 'F' as PatientSex,
    patientAge: 36,
    ...overrides,
  };
}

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
        content: sections.indication
          ? [{ type: 'text', text: sections.indication }]
          : undefined,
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
        content: sections.findings
          ? [{ type: 'text', text: sections.findings }]
          : undefined,
      },
    );
  }

  if (sections.captions) {
    sections.captions.forEach((caption, idx) => {
      content.push({
        type: 'keyImage',
        attrs: { imageId: `img-03-${idx + 1}`, caption },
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
        content: sections.impression
          ? [{ type: 'text', text: sections.impression }]
          : undefined,
      },
    );
  }

  return { type: 'doc', content };
}

describe('runClinicalChecks (deterministic advisory engine)', () => {
  it('flags distant anatomy mismatch (e.g., knee mentioned inside MRI Brain) with blockIndex and advisory phrasing', () => {
    const doc = makeDoc({
      indication: 'Recurrent migraine with visual aura.',
      findings: 'Right knee, with pain and problems.',
      impression: 'No acute intracranial abnormality.',
    });

    const issues = runClinicalChecks(makeStudy(), doc);
    const anatomy = issues.find((i) => i.category === 'anatomy');

    expect(anatomy).toBeDefined();
    expect(anatomy?.severity).toBe('verify');
    expect(anatomy?.section).toBe('Findings');
    expect(anatomy?.matchedTerm).toBe('knee');
    expect(anatomy?.blockIndex).toBe(3); // 0:h2, 1:p, 2:h2(Findings), 3:p(Findings body)
    expect(anatomy?.detail.toLowerCase()).toContain('confirm');
  });

  it('does not flag neighboring anatomy or historical/comparison mentions', () => {
    const abdomenStudy = makeStudy({
      bodyPart: 'Abdomen and Pelvis',
      description: 'CT Abdomen and Pelvis with IV contrast',
      modality: 'CT',
    });
    const abdomenDoc = makeDoc({
      findings:
        'Lung bases are clear. Degenerative changes of the lower lumbar spine. Liver and spleen are unremarkable.',
      impression: 'Unremarkable CT abdomen and pelvis.',
    });
    expect(
      runClinicalChecks(abdomenStudy, abdomenDoc).filter(
        (i) => i.category === 'anatomy',
      ),
    ).toEqual([]);

    const brainWithHistory = makeDoc({
      indication: 'History of right knee surgery; now presenting with migraine.',
      findings: 'Normal brain parenchyma without acute intracranial mass.',
      impression: 'Normal MRI brain.',
    });
    expect(runClinicalChecks(makeStudy(), brainWithHistory)).toEqual([]);
  });

  it('flags patient sex vs sex-specific anatomy without triggering on cervical spine', () => {
    const femaleDoc = makeDoc({
      findings: 'Mildly enlarged prostate gland with benign appearance.',
      impression: 'Enlarged prostate.',
    });
    const femaleIssues = runClinicalChecks(
      makeStudy({
        bodyPart: 'Abdomen and Pelvis',
        description: 'CT Abdomen and Pelvis with IV contrast',
        modality: 'CT',
        patientSex: 'F',
      }),
      femaleDoc,
    );
    expect(femaleIssues.some((i) => i.category === 'sex_anatomy')).toBe(true);

    const maleUterusDoc = makeDoc({
      findings: 'Enlarged uterus with intramural fibroid.',
      impression: 'Uterine fibroid.',
    });
    const maleIssues = runClinicalChecks(
      makeStudy({
        bodyPart: 'Abdomen and Pelvis',
        description: 'CT Abdomen and Pelvis with IV contrast',
        modality: 'CT',
        patientSex: 'M',
      }),
      maleUterusDoc,
    );
    expect(maleIssues.some((i) => i.category === 'sex_anatomy')).toBe(true);

    // Review Focus #2: "cervical" in Cervical Spine for a male patient MUST NOT trigger uterus/cervix check
    const maleCervicalSpineDoc = makeDoc({
      findings:
        'Normal cervical vertebral body heights and cervical spinal alignment without cord compression.',
      impression: 'Unremarkable cervical spine CT.',
    });
    expect(
      runClinicalChecks(
        makeStudy({
          bodyPart: 'Cervical Spine',
          description: 'CT Cervical Spine without contrast',
          modality: 'CT',
          patientSex: 'M',
        }),
        maleCervicalSpineDoc,
      ),
    ).toEqual([]);
  });

  it('flags modality and contrast contradictions while ignoring prior/comparison and negated phrases', () => {
    const withoutContrastDoc = makeDoc({
      findings:
        'Following IV contrast administration, there is avidly enhancing dural thickening.',
      impression: 'Post-contrast enhancement noted.',
    });
    const contrastIssues = runClinicalChecks(makeStudy(), withoutContrastDoc);
    expect(
      contrastIssues.some(
        (i) => i.category === 'modality_contrast' && i.id.includes('contrast'),
      ),
    ).toBe(true);

    // Review Focus #4: negated contrast phrases on without-contrast exam must NOT flag
    const cleanNonContrastDoc = makeDoc({
      findings:
        'Performed without contrast. No acute intracranial hemorrhage. Enhancement cannot be evaluated on this non-contrast study.',
      impression: 'Normal non-contrast MRI brain.',
    });
    expect(
      runClinicalChecks(makeStudy(), cleanNonContrastDoc).filter(
        (i) => i.category === 'modality_contrast',
      ),
    ).toEqual([]);

    // Present-tense wrong modality flags
    const wrongModalityDoc = makeDoc({
      findings: 'This CT demonstrates normal ventricular caliber.',
      impression: 'Normal brain.',
    });
    expect(
      runClinicalChecks(makeStudy({ modality: 'MRI' }), wrongModalityDoc).some(
        (i) => i.category === 'modality_contrast' && i.id.includes('modality'),
      ),
    ).toBe(true);

    // Review Focus #3: prior/comparison/recommendation modality mentions must NOT flag
    const validComparisonDoc = makeDoc({
      findings:
        'Compared with prior CT from last year, ventricles are unchanged. Recommend ultrasound if symptoms persist.',
      impression: 'Stable MRI brain.',
    });
    expect(
      runClinicalChecks(makeStudy({ modality: 'MRI' }), validComparisonDoc).filter(
        (i) => i.category === 'modality_contrast',
      ),
    ).toEqual([]);
  });

  it('flags Findings vs Impression negation contradictions while ignoring clinical hedging', () => {
    const contradictionDoc = makeDoc({
      findings: 'Lungs are clear. No pneumothorax or pleural effusion.',
      impression: 'Small pneumothorax.',
    });
    const issues = runClinicalChecks(
      makeStudy({
        bodyPart: 'Chest',
        description: 'XR Chest 2 Views',
        modality: 'XR',
      }),
      contradictionDoc,
    );
    expect(
      issues.some((i) => i.category === 'negation_contradiction'),
    ).toBe(true);

    // Hedging ("rule out" / "cannot exclude") should NOT produce a false contradiction
    const hedgedDoc = makeDoc({
      findings: 'No displaced fracture identified.',
      impression: 'No acute fracture; cannot exclude occult nondisplaced fracture.',
    });
    expect(
      runClinicalChecks(
        makeStudy({
          bodyPart: 'Right Ankle',
          description: 'XR Right Ankle 3 Views',
          modality: 'XR',
          laterality: 'right',
        }),
        hedgedDoc,
      ).filter((i) => i.category === 'negation_contradiction'),
    ).toEqual([]);
  });

  it('flags unreplaced template placeholders as verify and empty Impression / blank captions as notes', () => {
    const doc = makeDoc({
      findings:
        'Normal ventricular caliber and midline structures measuring [insert size] mm.',
      captions: [''],
      impression: '',
    });

    const issues = runClinicalChecks(makeStudy(), doc);
    expect(
      issues.some(
        (i) => i.category === 'completeness' && i.severity === 'verify',
      ),
    ).toBe(true);
    expect(
      issues.some(
        (i) =>
          i.category === 'completeness' &&
          i.severity === 'note' &&
          i.id === 'empty-impression',
      ),
    ).toBe(true);
    expect(
      issues.some(
        (i) =>
          i.category === 'completeness' &&
          i.severity === 'note' &&
          i.id.startsWith('blank-caption-'),
      ),
    ).toBe(true);
  });

  it('supports left-sided / right-sided phrasing and updates signature when excerpt changes', () => {
    const doc1 = makeDoc({
      findings: 'Right medial meniscal tear.',
      impression: 'Left-sided meniscal tear.',
    });
    const doc2 = makeDoc({
      findings: 'Right medial meniscal tear.',
      impression: 'Left-sided anterior cruciate ligament tear.',
    });
    const kneeStudy = makeStudy({
      bodyPart: 'Right Knee',
      description: 'MRI Right Knee without contrast',
      laterality: 'right',
    });

    const issues1 = runClinicalChecks(kneeStudy, doc1);
    const issues2 = runClinicalChecks(kneeStudy, doc2);

    expect(issues1).toHaveLength(1);
    expect(issues2).toHaveLength(1);
    // Review Focus #5: confirmation signature changes when wording changes
    expect(issues1[0]!.signature).not.toBe(issues2[0]!.signature);
  });

  it('flags out-of-scale dictation measurements while ignoring plausible sizes and patient height', () => {
    const extremeCmDoc = makeDoc({
      findings: 'Well-circumscribed 45 cm arachnoid cyst in the left temporal fossa.',
      impression: 'Arachnoid cyst.',
    });
    const cmIssues = runClinicalChecks(makeStudy(), extremeCmDoc);
    expect(
      cmIssues.some(
        (i) => i.id.startsWith('measurement-scale-') && i.matchedTerm === '45 cm',
      ),
    ).toBe(true);

    const extremeMmDoc = makeDoc({
      findings: 'Tiny 0.02 mm focus of signal abnormality.',
      impression: 'Nonspecific focus.',
    });
    expect(
      runClinicalChecks(makeStudy(), extremeMmDoc).some((i) =>
        i.id.startsWith('measurement-scale-'),
      ),
    ).toBe(true);

    const plausibleDoc = makeDoc({
      findings:
        'Patient height 172 cm. Unremarkable ventricles with a 1.4 cm pineal cyst and 6 mm mucosal thickening.',
      impression: 'Benign pineal cyst.',
    });
    expect(
      runClinicalChecks(makeStudy(), plausibleDoc).filter((i) =>
        i.id.startsWith('measurement-scale-'),
      ),
    ).toEqual([]);
  });

  it('flags orphan Figure N and generic key image references when corresponding images are not placed', () => {
    const missingFig2Doc = makeDoc({
      findings: 'Meniscal tear best demonstrated on Figure 2.',
      captions: ['Sagittal view of medial meniscus.'],
      impression: 'Medial meniscal tear.',
    });
    const kneeStudy = makeStudy({
      bodyPart: 'Right Knee',
      description: 'MRI Right Knee without contrast',
      laterality: 'right',
    });
    expect(
      runClinicalChecks(kneeStudy, missingFig2Doc).some(
        (i) => i.id.startsWith('orphan-figure-') && i.matchedTerm === 'Figure 2',
      ),
    ).toBe(true);

    const validFig1Doc = makeDoc({
      findings: 'Meniscal tear best demonstrated on Figure 1.',
      captions: ['Sagittal view of medial meniscus.'],
      impression: 'Medial meniscal tear.',
    });
    expect(
      runClinicalChecks(kneeStudy, validFig1Doc).filter((i) =>
        i.id.startsWith('orphan-'),
      ),
    ).toEqual([]);

    const genericMissingDoc = makeDoc({
      findings: 'Small joint effusion, see key image for details.',
      impression: 'Small joint effusion.',
    });
    expect(
      runClinicalChecks(kneeStudy, genericMissingDoc).some((i) =>
        i.id.startsWith('orphan-key-image-ref-'),
      ),
    ).toBe(true);
  });

  it('Review Focus #1: produces ZERO false positives across all 10 seeded studies (only study-01 flags its intentional laterality mismatch)', () => {
    for (const bundle of SEED_STUDIES) {
      const issues = runClinicalChecks(
        {
          laterality: bundle.laterality,
          bodyPart: bundle.bodyPart,
          description: bundle.description,
          modality: bundle.modality,
          patientSex: bundle.patientSex,
          patientAge: bundle.patientAge,
        },
        bundle.report.content,
      );

      if (bundle.id === 'study-01') {
        expect(issues).toHaveLength(1);
        expect(issues[0]!.category).toBe('laterality');
        expect(issues[0]!.severity).toBe('verify');
      } else {
        expect(issues, `Unexpected issue on seeded ${bundle.id}`).toEqual([]);
      }
    }
  });
});
