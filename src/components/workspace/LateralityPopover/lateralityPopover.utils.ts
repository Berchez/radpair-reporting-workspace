import type { ClinicalCheckCategory, ClinicalCheckIssue } from '@/lib/types';

export interface PartitionedClinicalChecks {
  activeVerify: ClinicalCheckIssue[];
  activeNotes: ClinicalCheckIssue[];
  confirmed: ClinicalCheckIssue[];
}

export function getClinicalCategoryLabel(
  category: ClinicalCheckCategory,
): string {
  switch (category) {
    case 'laterality':
      return 'Laterality';
    case 'anatomy':
      return 'Anatomy';
    case 'sex_anatomy':
      return 'Patient anatomy';
    case 'modality_contrast':
      return 'Modality & contrast';
    case 'negation_contradiction':
      return 'Consistency';
    case 'completeness':
      return 'Completeness';
  }
}

export function partitionClinicalChecks(
  issues: ClinicalCheckIssue[],
  confirmedSignatures: ReadonlySet<string>,
): PartitionedClinicalChecks {
  const activeVerify: ClinicalCheckIssue[] = [];
  const activeNotes: ClinicalCheckIssue[] = [];
  const confirmed: ClinicalCheckIssue[] = [];

  for (const issue of issues) {
    if (issue.severity === 'verify') {
      if (confirmedSignatures.has(issue.signature)) {
        confirmed.push(issue);
      } else {
        activeVerify.push(issue);
      }
    } else {
      activeNotes.push(issue);
    }
  }

  return { activeVerify, activeNotes, confirmed };
}
