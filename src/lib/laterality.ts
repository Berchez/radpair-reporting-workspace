import type {
  LateralityIssue,
  ReportDocument,
  StudyLaterality,
} from '@/lib/types';

type Side = 'left' | 'right';

interface SectionBlockLine {
  text: string;
  blockIndex: number;
}

interface SectionEntry {
  section: string;
  lines: SectionBlockLine[];
}

interface KeyImageCaptionEntry {
  index: number;
  imageId: string;
  caption: string;
  blockIndex: number;
}

const COMPARISON_OR_BILATERAL_PATTERN =
  /\b(contralateral|compared\s+(?:to|with)|comparison\s+(?:to|with)|versus|vs\.?|bilateral(?:ly)?|both\s+sides)\b/i;

function isNegatedOrNormalMention(clause: string, side: Side): boolean {
  const negatedPattern = new RegExp(
    `\\b(?:no|without|normal|unremarkable|intact|clear|absent|negative\\s+for)\\s+(?:acute\\s+|significant\\s+|evidence\\s+of\\s+)?(?:the\\s+)?${side}(?:-sided)?\\b`,
    'i',
  );
  return negatedPattern.test(clause);
}

function splitClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?;\n])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function collectBlockText(
  nodes: Array<{ type: string; text?: string }> | undefined,
): string {
  if (!nodes) return '';
  return nodes
    .map((n) =>
      n.type === 'text' ? (n.text ?? '') : n.type === 'hardBreak' ? ' ' : '',
    )
    .join('')
    .trim();
}

function extractSectionsAndCaptions(doc: ReportDocument): {
  sections: SectionEntry[];
  captions: KeyImageCaptionEntry[];
} {
  const sections: SectionEntry[] = [];
  const captions: KeyImageCaptionEntry[] = [];
  let currentSection = 'Report';
  let keyImageCounter = 0;

  const appendToSection = (
    section: string,
    text: string,
    blockIndex: number,
  ) => {
    if (!text) return;
    const existing = sections.find((entry) => entry.section === section);
    if (existing) {
      existing.lines.push({ text, blockIndex });
    } else {
      sections.push({ section, lines: [{ text, blockIndex }] });
    }
  };

  doc.content.forEach((block, blockIndex) => {
    if (block.type === 'heading') {
      const heading = collectBlockText(block.content);
      if (heading) {
        currentSection = heading;
      }
      return;
    }

    if (block.type === 'keyImage') {
      keyImageCounter += 1;
      if (block.attrs.caption.trim()) {
        captions.push({
          index: keyImageCounter,
          imageId: block.attrs.imageId,
          caption: block.attrs.caption.trim(),
          blockIndex,
        });
      }
      return;
    }

    if (block.type === 'paragraph') {
      appendToSection(currentSection, collectBlockText(block.content), blockIndex);
      return;
    }

    if (block.type === 'bulletList' || block.type === 'orderedList') {
      for (const item of block.content) {
        for (const child of item.content) {
          if (child.type === 'paragraph') {
            appendToSection(
              currentSection,
              collectBlockText(child.content),
              blockIndex,
            );
          } else if (
            child.type === 'bulletList' ||
            child.type === 'orderedList'
          ) {
            for (const nested of child.content) {
              for (const nestedParagraph of nested.content) {
                appendToSection(
                  currentSection,
                  collectBlockText(nestedParagraph.content),
                  blockIndex,
                );
              }
            }
          }
        }
      }
    }
  });

  return { sections, captions };
}

interface SideMatch {
  clause: string;
  blockIndex: number;
}

function findPositiveSidesInLines(lines: SectionBlockLine[]): {
  leftClauses: SideMatch[];
  rightClauses: SideMatch[];
  hasBilateral: boolean;
} {
  const leftClauses: SideMatch[] = [];
  const rightClauses: SideMatch[] = [];
  let hasBilateral = false;

  for (const line of lines) {
    for (const clause of splitClauses(line.text)) {
      if (/\bbilateral(?:ly)?\b/i.test(clause)) {
        hasBilateral = true;
      }
      if (COMPARISON_OR_BILATERAL_PATTERN.test(clause)) {
        continue;
      }
      if (
        /\bleft(?:-sided)?\b/i.test(clause) &&
        !isNegatedOrNormalMention(clause, 'left')
      ) {
        leftClauses.push({ clause, blockIndex: line.blockIndex });
      }
      if (
        /\bright(?:-sided)?\b/i.test(clause) &&
        !isNegatedOrNormalMention(clause, 'right')
      ) {
        rightClauses.push({ clause, blockIndex: line.blockIndex });
      }
    }
  }

  return { leftClauses, rightClauses, hasBilateral };
}

function isIndicationSection(sectionName: string): boolean {
  return /^(clinical\s+indication|indication|history|clinical\s+history|technique|comparison):?$/i.test(
    sectionName.trim(),
  );
}

function isFindingsSection(sectionName: string): boolean {
  return /^findings?:?$/i.test(sectionName.trim());
}

function isImpressionSection(sectionName: string): boolean {
  return /^(impression|conclusion|summary):?$/i.test(sectionName.trim());
}

function truncateExcerpt(text: string, max = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export function checkLaterality(
  study: {
    laterality: StudyLaterality;
    bodyPart: string;
    description: string;
  },
  doc: ReportDocument,
): LateralityIssue[] {
  const issues: LateralityIssue[] = [];
  const { sections, captions } = extractSectionsAndCaptions(doc);

  // Rule 1 & Rule 3: Unilateral study metadata vs report sections & key image captions
  if (study.laterality === 'left' || study.laterality === 'right') {
    const expectedSide: Side = study.laterality;
    const oppositeSide: Side = expectedSide === 'left' ? 'right' : 'left';

    for (const entry of sections) {
      if (isIndicationSection(entry.section)) continue;
      const sides = findPositiveSidesInLines(entry.lines);
      const oppositeClauses =
        oppositeSide === 'left' ? sides.leftClauses : sides.rightClauses;

      if (oppositeClauses.length > 0) {
        const first = oppositeClauses[0]!;
        const excerpt = truncateExcerpt(first.clause);
        issues.push({
          id: `study-mismatch-${entry.section.toLowerCase().replace(/\s+/g, '-')}`,
          kind: 'study_mismatch',
          severity: 'warning',
          title: `Possible laterality mismatch in ${entry.section}`,
          detail: `Study is ${study.bodyPart} (${expectedSide}), but ${entry.section} mentions "${oppositeSide}": "${excerpt}". Please confirm this is intended.`,
          section: entry.section,
          matchedTerm: oppositeSide,
          expectedSide,
          blockIndex: first.blockIndex,
        });
      }
    }

    for (const item of captions) {
      const sides = findPositiveSidesInLines([
        { text: item.caption, blockIndex: item.blockIndex },
      ]);
      const oppositeClauses =
        oppositeSide === 'left' ? sides.leftClauses : sides.rightClauses;

      if (oppositeClauses.length > 0) {
        issues.push({
          id: `caption-mismatch-${item.imageId}-${item.index}`,
          kind: 'caption_mismatch',
          severity: 'warning',
          title: `Key image #${item.index} caption mentions "${oppositeSide}"`,
          detail: `Study is ${study.bodyPart} (${expectedSide}), but caption reads: "${truncateExcerpt(item.caption)}". Please confirm this is intended.`,
          section: `Key image #${item.index}`,
          matchedTerm: oppositeSide,
          expectedSide,
          blockIndex: item.blockIndex,
          imageId: item.imageId,
        });
      }
    }

    return issues;
  }

  // Rule 2: Non-lateral/bilateral studies — Findings vs Impression contradiction
  const findingsEntry = sections.find((entry) =>
    isFindingsSection(entry.section),
  );
  const impressionEntry = sections.find((entry) =>
    isImpressionSection(entry.section),
  );

  if (findingsEntry && impressionEntry) {
    const findingsSides = findPositiveSidesInLines(findingsEntry.lines);
    const impressionSides = findPositiveSidesInLines(impressionEntry.lines);

    if (!findingsSides.hasBilateral && !impressionSides.hasBilateral) {
      const findingsOnlyRight =
        findingsSides.rightClauses.length > 0 &&
        findingsSides.leftClauses.length === 0;
      const findingsOnlyLeft =
        findingsSides.leftClauses.length > 0 &&
        findingsSides.rightClauses.length === 0;

      const impressionOnlyLeft =
        impressionSides.leftClauses.length > 0 &&
        impressionSides.rightClauses.length === 0;
      const impressionOnlyRight =
        impressionSides.rightClauses.length > 0 &&
        impressionSides.leftClauses.length === 0;

      if (findingsOnlyRight && impressionOnlyLeft) {
        const impMatch = impressionSides.leftClauses[0]!;
        issues.push({
          id: 'section-contradiction-right-left',
          kind: 'section_contradiction',
          severity: 'warning',
          title: 'Findings and Impression disagree on side',
          detail: `Findings reference "right" ("${truncateExcerpt(findingsSides.rightClauses[0]!.clause)}") while Impression references "left" ("${truncateExcerpt(impMatch.clause)}"). Please confirm this is intended.`,
          section: impressionEntry.section,
          matchedTerm: 'left',
          expectedSide: 'right',
          blockIndex: impMatch.blockIndex,
        });
      } else if (findingsOnlyLeft && impressionOnlyRight) {
        const impMatch = impressionSides.rightClauses[0]!;
        issues.push({
          id: 'section-contradiction-left-right',
          kind: 'section_contradiction',
          severity: 'warning',
          title: 'Findings and Impression disagree on side',
          detail: `Findings reference "left" ("${truncateExcerpt(findingsSides.leftClauses[0]!.clause)}") while Impression references "right" ("${truncateExcerpt(impMatch.clause)}"). Please confirm this is intended.`,
          section: impressionEntry.section,
          matchedTerm: 'right',
          expectedSide: 'left',
          blockIndex: impMatch.blockIndex,
        });
      }
    }
  }

  return issues;
}
