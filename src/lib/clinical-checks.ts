import type {
  ClinicalCheckIssue,
  Modality,
  PatientSex,
  ReportDocument,
  StudyLaterality,
} from '@/lib/types';
import { checkLaterality } from '@/lib/laterality';

export interface ClinicalCheckStudyInput {
  laterality: StudyLaterality;
  bodyPart: string;
  description: string;
  modality: Modality;
  patientSex: PatientSex;
  patientAge?: number;
}

interface ExtractedLine {
  section: string;
  text: string;
  blockIndex: number;
  imageId?: string;
}

interface ExtractedDoc {
  lines: ExtractedLine[];
  findingsLines: ExtractedLine[];
  impressionLines: ExtractedLine[];
  impressionHeadingBlockIndex: number | null;
  keyImageCount: number;
  blankCaptions: Array<{ index: number; imageId: string; blockIndex: number }>;
}

type AnatomyRegion =
  | 'head_brain'
  | 'chest'
  | 'abdomen_pelvis'
  | 'cervical_spine'
  | 'lumbar_spine'
  | 'shoulder'
  | 'hip'
  | 'knee'
  | 'ankle';

const IGNORED_SECTIONS_PATTERN =
  /^(clinical\s+indication|indication|history|clinical\s+history|comparison):?$/i;

const HISTORY_OR_COMPARISON_CLAUSE_PATTERN =
  /\b(prior|previous|compared\s+(?:to|with)|comparison\s+(?:to|with)|history\s+of|status\s+post|s\/p|referred\s+from|recommend(?:ed)?|correlate\s+with|follow-?up\s+with|contralateral)\b/i;

const HEDGING_PATTERN =
  /\b(rule\s+out|cannot\s+exclude|can\s+not\s+exclude|may\s+represent|possible|suspicious\s+for|vs\.?|versus|differential)\b/i;

const PLACEHOLDER_PATTERN =
  /(\[[^\]\n]{1,40}\]|<<<[^>\n]{1,40}>>>|<{2,}[^>\n]{0,30}>{2,}|_{3,}|\b(?:TBD|FIXME|XXX)\b)/;

const MEASUREMENT_PATTERN =
  /\b(\d+(?:\.\d+)?)\s*(cm|centimeters?|mm|millimeters?)\b/gi;

const HEIGHT_CONTEXT_PATTERN = /\b(height|tall|stature|patient\s+measures)\b/i;

const FIGURE_NUMBER_REF_PATTERN = /\b(?:Figure|Fig\.?)\s*(\d{1,2})\b/gi;

const GENERIC_KEY_IMAGE_REF_PATTERN =
  /\b(?:see|shown\s+(?:on|in)|annotated\s+(?:on|in)|depicted\s+(?:on|in))\s+(?:the\s+)?key\s+images?\b/i;

// Strictly distant anatomy dictionaries — overlapping adjacent bones (e.g., femur, spine)
// are deliberately omitted so legitimate neighboring mentions never create false positives.
const REGION_KEYWORDS: Record<AnatomyRegion, Array<{ label: string; pattern: RegExp }>> = {
  head_brain: [
    { label: 'brain', pattern: /\b(brain|intracranial|cerebral|cerebellar|ventricles?|parenchyma|hippocamp\w+)\b/i },
  ],
  chest: [
    { label: 'chest/lung', pattern: /\b(pneumothorax|mediastin\w+|cardiomegaly|pulmonary\s+edema|endotracheal)\b/i },
  ],
  abdomen_pelvis: [
    { label: 'abdomen/pelvis', pattern: /\b(gallbladder|spleen|pancreas|appendix|appendicitis|cholecystitis|biliary|hepatic|renal\s+calculus)\b/i },
  ],
  cervical_spine: [
    { label: 'cervical spine', pattern: /\b(cervical\s+spine|c[1-7]-c[1-7]|odontoid)\b/i },
  ],
  lumbar_spine: [
    { label: 'lumbar spine', pattern: /\b(lumbar\s+spine|l[1-5]-[ls][1-5]|conus\s+medullaris|cauda\s+equina)\b/i },
  ],
  shoulder: [
    { label: 'shoulder', pattern: /\b(shoulder|rotator\s+cuff|supraspinatus|glenohumeral|acromioclavicular|humeral\s+head)\b/i },
  ],
  hip: [
    { label: 'hip', pattern: /\b(hip\s+joint|acetabul\w+|femoral\s+head|femoral\s+neck|labral\s+tear\s+of\s+the\s+hip)\b/i },
  ],
  knee: [
    { label: 'knee', pattern: /\b(knee|menisc\w+|patella\w*|suprapatellar|anterior\s+cruciate|posterior\s+cruciate|\bACL\b|\bPCL\b|\bMCL\b|\bLCL\b)\b/i },
  ],
  ankle: [
    { label: 'ankle', pattern: /\b(ankle|malleol\w+|talus|talar|calcane\w+|achilles\s+tendon|syndesmosis)\b/i },
  ],
};

// Only clearly distant regions conflict with each other
const DISTANT_CONFLICTS: Record<AnatomyRegion, AnatomyRegion[]> = {
  head_brain: ['chest', 'abdomen_pelvis', 'lumbar_spine', 'shoulder', 'hip', 'knee', 'ankle'],
  chest: ['head_brain', 'lumbar_spine', 'hip', 'knee', 'ankle'],
  abdomen_pelvis: ['head_brain', 'cervical_spine', 'shoulder', 'knee', 'ankle'],
  cervical_spine: ['abdomen_pelvis', 'lumbar_spine', 'hip', 'knee', 'ankle'],
  lumbar_spine: ['head_brain', 'chest', 'cervical_spine', 'shoulder', 'knee', 'ankle'],
  shoulder: ['head_brain', 'abdomen_pelvis', 'lumbar_spine', 'hip', 'knee', 'ankle'],
  hip: ['head_brain', 'chest', 'cervical_spine', 'shoulder', 'knee', 'ankle'],
  knee: ['head_brain', 'chest', 'abdomen_pelvis', 'cervical_spine', 'lumbar_spine', 'shoulder', 'hip', 'ankle'],
  ankle: ['head_brain', 'chest', 'abdomen_pelvis', 'cervical_spine', 'lumbar_spine', 'shoulder', 'hip', 'knee'],
};

const MALE_ONLY_ANATOMY_PATTERN =
  /\b(prostate|prostatic|testis|testes|testicle|testicular|scrotum|scrotal|epididymis|seminal\s+vesicles?)\b/i;

// Note: standalone "cervical" is intentionally excluded to avoid matching "cervical spine"
const FEMALE_ONLY_ANATOMY_PATTERN =
  /\b(uterus|uterine|endometrium|endometrial|myometrium|ovary|ovaries|ovarian|adnexa|adnexal|fallopian|fibroids?|uterine\s+cervix|cervical\s+os|gravid|pregnancy|gestational\s+sac)\b/i;

const POSITIVE_CONTRAST_PATTERN =
  /\b((?:following|after)\s+(?:iv\s+|intravenous\s+)?contrast|intravenous\s+contrast\s+(?:was\s+)?administered|post-?contrast\s+enhanc\w+|avidly\s+enhanc\w+|rim-?enhanc\w+|contrast\s+enhancement\s+(?:is\s+)?(?:present|seen|noted|demonstrated))\b/i;

const NEGATED_CONTRAST_PATTERN =
  /\b(without\s+(?:iv\s+|intravenous\s+)?contrast|non-?contrast|no\s+(?:iv\s+|intravenous\s+)?contrast|cannot\s+be\s+(?:evaluated|assessed)\s+.*contrast|not\s+administered)\b/i;

const HIGH_SIGNAL_FINDINGS: Array<{ term: string; pattern: string }> = [
  { term: 'pneumothorax', pattern: 'pneumothorax' },
  { term: 'pleural effusion', pattern: 'pleural\\s+effusion' },
  { term: 'fracture', pattern: 'fracture' },
  { term: 'dislocation', pattern: 'dislocation' },
  { term: 'consolidation', pattern: 'consolidation' },
  { term: 'pneumonia', pattern: 'pneumonia' },
  { term: 'intracranial hemorrhage', pattern: '(?:intracranial\\s+)?hemorrhage' },
  { term: 'infarct', pattern: '(?:acute\\s+)?infarct(?:ion)?' },
  { term: 'ischemia', pattern: '(?:acute\\s+)?ischemia' },
  { term: 'hydrocephalus', pattern: 'hydrocephalus' },
  { term: 'herniation', pattern: 'herniation' },
  { term: 'meniscal tear', pattern: 'meniscal\\s+tear' },
  { term: 'appendicitis', pattern: 'appendicitis' },
  { term: 'cholecystitis', pattern: 'cholecystitis' },
  { term: 'bowel obstruction', pattern: '(?:bowel\\s+)?obstruction' },
  { term: 'free air', pattern: 'free\\s+(?:intraperitoneal\\s+)?air' },
  { term: 'osteonecrosis', pattern: 'osteonecrosis' },
  { term: 'cord compression', pattern: 'cord\\s+compression' },
];

function collectInlineText(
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

function splitClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?;\n])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function truncateExcerpt(text: string, max = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function makeSignature(id: string, excerpt: string): string {
  return `${id}::${excerpt.toLowerCase().replace(/\s+/g, ' ').trim()}`;
}

function extractDocument(doc: ReportDocument): ExtractedDoc {
  const lines: ExtractedLine[] = [];
  const findingsLines: ExtractedLine[] = [];
  const impressionLines: ExtractedLine[] = [];
  const blankCaptions: Array<{ index: number; imageId: string; blockIndex: number }> = [];
  let impressionHeadingBlockIndex: number | null = null;
  let currentSection = 'Report';
  let keyImageCounter = 0;

  const pushLine = (entry: ExtractedLine) => {
    if (!entry.text) return;
    lines.push(entry);
    if (/^findings?:?$/i.test(entry.section.trim())) {
      findingsLines.push(entry);
    } else if (/^(impression|conclusion|summary):?$/i.test(entry.section.trim())) {
      impressionLines.push(entry);
    }
  };

  doc.content.forEach((block, blockIndex) => {
    if (block.type === 'heading') {
      const heading = collectInlineText(block.content);
      if (heading) {
        currentSection = heading;
        if (/^(impression|conclusion|summary):?$/i.test(heading.trim())) {
          impressionHeadingBlockIndex = blockIndex;
        }
      }
      return;
    }

    if (block.type === 'keyImage') {
      keyImageCounter += 1;
      const caption = block.attrs.caption.trim();
      if (!caption) {
        blankCaptions.push({
          index: keyImageCounter,
          imageId: block.attrs.imageId,
          blockIndex,
        });
      } else {
        lines.push({
          section: `Key image #${keyImageCounter}`,
          text: caption,
          blockIndex,
          imageId: block.attrs.imageId,
        });
      }
      return;
    }

    if (block.type === 'paragraph') {
      pushLine({
        section: currentSection,
        text: collectInlineText(block.content),
        blockIndex,
      });
      return;
    }

    if (block.type === 'bulletList' || block.type === 'orderedList') {
      for (const item of block.content) {
        for (const child of item.content) {
          if (child.type === 'paragraph') {
            pushLine({
              section: currentSection,
              text: collectInlineText(child.content),
              blockIndex,
            });
          } else if (
            child.type === 'bulletList' ||
            child.type === 'orderedList'
          ) {
            for (const nested of child.content) {
              for (const nestedParagraph of nested.content) {
                pushLine({
                  section: currentSection,
                  text: collectInlineText(nestedParagraph.content),
                  blockIndex,
                });
              }
            }
          }
        }
      }
    }
  });

  return {
    lines,
    findingsLines,
    impressionLines,
    impressionHeadingBlockIndex,
    keyImageCount: keyImageCounter,
    blankCaptions,
  };
}

function resolveStudyAnatomyRegion(
  bodyPart: string,
  description: string,
): AnatomyRegion | null {
  const combined = `${bodyPart} ${description}`.toLowerCase();
  if (/\b(brain|head|crani\w+)\b/.test(combined)) return 'head_brain';
  if (/\b(cervical\s+spine)\b/.test(combined)) return 'cervical_spine';
  if (/\b(lumbar\s+spine)\b/.test(combined)) return 'lumbar_spine';
  if (/\b(abdomen|pelvis)\b/.test(combined)) return 'abdomen_pelvis';
  if (/\b(chest|thorax)\b/.test(combined)) return 'chest';
  if (/\b(shoulder)\b/.test(combined)) return 'shoulder';
  if (/\b(hip)\b/.test(combined)) return 'hip';
  if (/\b(knee)\b/.test(combined)) return 'knee';
  if (/\b(ankle)\b/.test(combined)) return 'ankle';
  return null;
}

function isNegatedTerm(clause: string, rawTermPattern: string): boolean {
  const negPrefix = new RegExp(
    `\\b(?:no|without|absent|negative\\s+for|free\\s+of|denies|no\\s+evidence\\s+of|no\\s+acute|no\\s+displaced|no\\s+focal|no\\s+significant)\\s+(?:\\w+\\s+){0,4}${rawTermPattern}\\b`,
    'i',
  );
  if (negPrefix.test(clause)) return true;

  // Handle compound negation lists like "no pneumothorax or pleural effusion"
  const negOrList = new RegExp(
    `\\b(?:no|without)\\s+[^.;!?,]{1,45}\\s+(?:or|nor)\\s+(?:\\w+\\s+){0,2}${rawTermPattern}\\b`,
    'i',
  );
  return negOrList.test(clause);
}

function getWrongModalityPatterns(
  modality: Modality,
): Array<{ label: string; pattern: RegExp }> {
  const ctPattern = {
    label: 'CT',
    pattern:
      /\b(?:this\s+CT|CT\s+(?:scan\s+)?(?:demonstrates|shows|reveals|confirms|is\s+unremarkable)|non-?contrast\s+CT|CT\s+of\s+the)\b/i,
  };
  const mriPattern = {
    label: 'MRI',
    pattern:
      /\b(?:this\s+MRI?|MRI\s+(?:demonstrates|shows|reveals|confirms|is\s+unremarkable)|MRI\s+of\s+the)\b/i,
  };
  const xrPattern = {
    label: 'radiograph/X-ray',
    pattern:
      /\b(?:this\s+(?:radiograph|x-?ray)|(?:radiograph|x-?ray)\s+(?:demonstrates|shows|reveals|confirms))\b/i,
  };
  const usPattern = {
    label: 'ultrasound',
    pattern:
      /\b(?:this\s+(?:ultrasound|sonogram)|(?:ultrasound|sonogram)\s+(?:demonstrates|shows|reveals|confirms))\b/i,
  };

  switch (modality) {
    case 'MRI':
      return [ctPattern, xrPattern, usPattern];
    case 'CT':
      return [mriPattern, xrPattern, usPattern];
    case 'XR':
      return [ctPattern, mriPattern, usPattern];
    case 'US':
      return [ctPattern, mriPattern, xrPattern];
  }
}

export function runClinicalChecks(
  study: ClinicalCheckStudyInput,
  doc: ReportDocument,
): ClinicalCheckIssue[] {
  const issues: ClinicalCheckIssue[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (issue: ClinicalCheckIssue) => {
    if (seenIds.has(issue.id)) return;
    seenIds.add(issue.id);
    issues.push(issue);
  };

  // 1. Laterality rules (composed cleanly from src/lib/laterality.ts)
  const lateralityIssues = checkLaterality(study, doc);
  for (const item of lateralityIssues) {
    pushUnique({
      id: `laterality-${item.id}`,
      signature: makeSignature(`laterality-${item.id}`, item.detail),
      category: 'laterality',
      severity: 'verify',
      title: item.title,
      detail: item.detail,
      section: item.section,
      matchedTerm: item.matchedTerm,
      blockIndex: item.blockIndex ?? 0,
      imageId: item.imageId,
    });
  }

  const extracted = extractDocument(doc);
  const studyRegion = resolveStudyAnatomyRegion(
    study.bodyPart,
    study.description,
  );
  const distantRegions = studyRegion ? DISTANT_CONFLICTS[studyRegion] : [];

  const isWithoutContrast =
    /\bwithout\s+(?:iv\s+|intravenous\s+)?contrast\b/i.test(study.description) &&
    !/\bwith\s+and\s+without\b/i.test(study.description);

  const wrongModalityPatterns = getWrongModalityPatterns(study.modality);
  const cmThreshold =
    studyRegion === 'chest' || studyRegion === 'abdomen_pelvis' ? 40 : 25;

  // 2–4 & 6a/6c/6d: Line-level rules across Findings, Impression, body sections, and captions
  for (const line of extracted.lines) {
    if (IGNORED_SECTIONS_PATTERN.test(line.section.trim())) {
      continue;
    }

    const sectionSlug = line.section.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    // 6a. Unreplaced dictation/template placeholders (always high-priority verify)
    const placeholderMatch = line.text.match(PLACEHOLDER_PATTERN);
    if (placeholderMatch) {
      const token = placeholderMatch[0];
      const excerpt = truncateExcerpt(line.text);
      const id = `placeholder-${sectionSlug}-${line.blockIndex}`;
      pushUnique({
        id,
        signature: makeSignature(id, excerpt),
        category: 'completeness',
        severity: 'verify',
        title: `Unreplaced placeholder in ${line.section}`,
        detail: `${line.section} contains "${token}" ("${excerpt}"). Please replace or confirm before signing.`,
        section: line.section,
        matchedTerm: token,
        blockIndex: line.blockIndex,
        imageId: line.imageId,
      });
    }

    for (const clause of splitClauses(line.text)) {
      const isComparisonOrHistory =
        HISTORY_OR_COMPARISON_CLAUSE_PATTERN.test(clause);

      // 6c. Out-of-scale dictation measurements (e.g., "45 cm" instead of "45 mm", or "0.02 mm")
      if (!isComparisonOrHistory && !HEIGHT_CONTEXT_PATTERN.test(clause)) {
        for (const m of clause.matchAll(MEASUREMENT_PATTERN)) {
          const numeric = Number.parseFloat(m[1] ?? '');
          const rawUnit = (m[2] ?? '').toLowerCase();
          if (!Number.isFinite(numeric) || numeric <= 0) continue;

          const isExtremeCm =
            rawUnit.startsWith('cm') || rawUnit.startsWith('centimeter')
              ? numeric >= cmThreshold
              : false;
          const isExtremeMm =
            rawUnit.startsWith('mm') || rawUnit.startsWith('millimeter')
              ? numeric <= 0.05
              : false;

          if (isExtremeCm || isExtremeMm) {
            const matchedPhrase = m[0];
            const excerpt = truncateExcerpt(clause);
            const id = `measurement-scale-${sectionSlug}-${line.blockIndex}-${matchedPhrase.toLowerCase().replace(/\s+/g, '')}`;
            pushUnique({
              id,
              signature: makeSignature(id, excerpt),
              category: 'completeness',
              severity: 'verify',
              title: `Verify measurement unit in ${line.section}`,
              detail: `${line.section} states "${matchedPhrase}" ("${excerpt}"). Please confirm the unit (cm vs. mm) is intended.`,
              section: line.section,
              matchedTerm: matchedPhrase,
              blockIndex: line.blockIndex,
              imageId: line.imageId,
            });
          }
        }
      }

      // 6d. Orphan Figure N or "see key image" references when image isn't placed
      if (!isComparisonOrHistory && !line.imageId) {
        for (const figMatch of clause.matchAll(FIGURE_NUMBER_REF_PATTERN)) {
          const figNum = Number.parseInt(figMatch[1] ?? '', 10);
          if (Number.isFinite(figNum) && figNum > extracted.keyImageCount) {
            const matchedPhrase = figMatch[0];
            const excerpt = truncateExcerpt(clause);
            const id = `orphan-figure-${sectionSlug}-${figNum}`;
            const countText =
              extracted.keyImageCount === 0
                ? 'no key images are currently placed'
                : `only ${extracted.keyImageCount} key image${extracted.keyImageCount === 1 ? ' is' : 's are'} currently placed`;
            pushUnique({
              id,
              signature: makeSignature(id, `${excerpt}|${extracted.keyImageCount}`),
              category: 'completeness',
              severity: 'verify',
              title: `Verify "${matchedPhrase}" reference in ${line.section}`,
              detail: `${line.section} references "${matchedPhrase}", but ${countText} in this report ("${excerpt}"). Please insert the figure or confirm the numbering.`,
              section: line.section,
              matchedTerm: matchedPhrase,
              blockIndex: line.blockIndex,
            });
          }
        }

        if (extracted.keyImageCount === 0) {
          const genericImgMatch = clause.match(GENERIC_KEY_IMAGE_REF_PATTERN);
          if (genericImgMatch) {
            const matchedPhrase = genericImgMatch[0];
            const excerpt = truncateExcerpt(clause);
            const id = `orphan-key-image-ref-${sectionSlug}`;
            pushUnique({
              id,
              signature: makeSignature(id, excerpt),
              category: 'completeness',
              severity: 'verify',
              title: `Verify key image reference in ${line.section}`,
              detail: `${line.section} mentions "${matchedPhrase}", but no key images are currently placed in this report. Please place an image or confirm this is intended.`,
              section: line.section,
              matchedTerm: matchedPhrase,
              blockIndex: line.blockIndex,
            });
          }
        }
      }

      // 2. Distant body-part / anatomy mismatch
      if (!isComparisonOrHistory && distantRegions.length > 0) {
        for (const conflictRegion of distantRegions) {
          const entries = REGION_KEYWORDS[conflictRegion];
          for (const kw of entries) {
            const match = clause.match(kw.pattern);
            if (!match) continue;
            const matchedWord = match[0];
            const excerpt = truncateExcerpt(clause);
            const id = `anatomy-${sectionSlug}-${conflictRegion}`;
            pushUnique({
              id,
              signature: makeSignature(id, excerpt),
              category: 'anatomy',
              severity: 'verify',
              title: `Verify anatomy in ${line.section}`,
              detail: `Study is ${study.bodyPart}, but ${line.section} mentions "${matchedWord.toLowerCase()}" ("${excerpt}"). Please confirm this is intended.`,
              section: line.section,
              matchedTerm: matchedWord.toLowerCase(),
              blockIndex: line.blockIndex,
              imageId: line.imageId,
            });
            break;
          }
        }
      }

      // 3. Patient sex vs sex-specific anatomy
      if (
        !isComparisonOrHistory &&
        (study.patientSex === 'F' || study.patientSex === 'M')
      ) {
        const pattern =
          study.patientSex === 'F'
            ? MALE_ONLY_ANATOMY_PATTERN
            : FEMALE_ONLY_ANATOMY_PATTERN;
        const match = clause.match(pattern);
        if (match && !isNegatedTerm(clause, match[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))) {
          const matchedWord = match[0];
          const sexLabel = study.patientSex === 'F' ? 'female (F)' : 'male (M)';
          const excerpt = truncateExcerpt(clause);
          const id = `sex-anatomy-${sectionSlug}-${matchedWord.toLowerCase()}`;
          pushUnique({
            id,
            signature: makeSignature(id, excerpt),
            category: 'sex_anatomy',
            severity: 'verify',
            title: `Verify patient anatomy in ${line.section}`,
            detail: `Patient is listed as ${sexLabel}, but ${line.section} mentions "${matchedWord.toLowerCase()}" ("${excerpt}"). Please confirm this is intended.`,
            section: line.section,
            matchedTerm: matchedWord.toLowerCase(),
            blockIndex: line.blockIndex,
            imageId: line.imageId,
          });
        }
      }

      // 4a. Contrast administration/enhancement on a "without contrast" study
      if (
        isWithoutContrast &&
        !isComparisonOrHistory &&
        !NEGATED_CONTRAST_PATTERN.test(clause)
      ) {
        const contrastMatch = clause.match(POSITIVE_CONTRAST_PATTERN);
        if (contrastMatch) {
          const matchedPhrase = contrastMatch[0];
          const excerpt = truncateExcerpt(clause);
          const id = `contrast-mismatch-${sectionSlug}`;
          pushUnique({
            id,
            signature: makeSignature(id, excerpt),
            category: 'modality_contrast',
            severity: 'verify',
            title: `Verify contrast statement in ${line.section}`,
            detail: `Study is ${study.description}, but ${line.section} mentions "${matchedPhrase}" ("${excerpt}"). Please confirm this is intended.`,
            section: line.section,
            matchedTerm: matchedPhrase,
            blockIndex: line.blockIndex,
            imageId: line.imageId,
          });
        }
      }

      // 4b. Wrong modality reference in present tense
      if (!isComparisonOrHistory) {
        for (const modCheck of wrongModalityPatterns) {
          const modMatch = clause.match(modCheck.pattern);
          if (!modMatch) continue;
          const excerpt = truncateExcerpt(clause);
          const id = `modality-mismatch-${sectionSlug}-${modCheck.label.toLowerCase()}`;
          pushUnique({
            id,
            signature: makeSignature(id, excerpt),
            category: 'modality_contrast',
            severity: 'verify',
            title: `Verify modality reference in ${line.section}`,
            detail: `Study modality is ${study.modality}, but ${line.section} refers to ${modCheck.label} ("${excerpt}"). Please confirm this is intended.`,
            section: line.section,
            matchedTerm: modMatch[0],
            blockIndex: line.blockIndex,
            imageId: line.imageId,
          });
        }
      }
    }
  }

  // 5. Findings <-> Impression negation contradiction on high-signal clinical terms
  if (
    extracted.findingsLines.length > 0 &&
    extracted.impressionLines.length > 0
  ) {
    for (const finding of HIGH_SIGNAL_FINDINGS) {
      const termRegex = new RegExp(`\\b${finding.pattern}\\b`, 'i');

      let findingsNegated: { clause: string; blockIndex: number } | null = null;
      let findingsPositive: { clause: string; blockIndex: number } | null = null;
      let impressionNegated: { clause: string; blockIndex: number } | null = null;
      let impressionPositive: { clause: string; blockIndex: number } | null = null;

      for (const line of extracted.findingsLines) {
        for (const clause of splitClauses(line.text)) {
          if (
            !termRegex.test(clause) ||
            HISTORY_OR_COMPARISON_CLAUSE_PATTERN.test(clause) ||
            HEDGING_PATTERN.test(clause)
          ) {
            continue;
          }
          if (isNegatedTerm(clause, finding.pattern)) {
            findingsNegated ??= { clause, blockIndex: line.blockIndex };
          } else {
            findingsPositive ??= { clause, blockIndex: line.blockIndex };
          }
        }
      }

      for (const line of extracted.impressionLines) {
        for (const clause of splitClauses(line.text)) {
          if (
            !termRegex.test(clause) ||
            HISTORY_OR_COMPARISON_CLAUSE_PATTERN.test(clause) ||
            HEDGING_PATTERN.test(clause)
          ) {
            continue;
          }
          if (isNegatedTerm(clause, finding.pattern)) {
            impressionNegated ??= { clause, blockIndex: line.blockIndex };
          } else {
            impressionPositive ??= { clause, blockIndex: line.blockIndex };
          }
        }
      }

      const termSlug = finding.term.replace(/\s+/g, '-');
      if (findingsNegated && !findingsPositive && impressionPositive && !impressionNegated) {
        const id = `negation-contradiction-${termSlug}`;
        const detail = `Findings negate "${finding.term}" ("${truncateExcerpt(findingsNegated.clause)}") while Impression states it affirmatively ("${truncateExcerpt(impressionPositive.clause)}"). Please confirm this is intended.`;
        pushUnique({
          id,
          signature: makeSignature(id, detail),
          category: 'negation_contradiction',
          severity: 'verify',
          title: `Verify "${finding.term}" between Findings and Impression`,
          detail,
          section: 'Impression',
          matchedTerm: finding.term,
          blockIndex: impressionPositive.blockIndex,
        });
      } else if (
        findingsPositive &&
        !findingsNegated &&
        impressionNegated &&
        !impressionPositive
      ) {
        const id = `negation-contradiction-${termSlug}`;
        const detail = `Findings describe "${finding.term}" ("${truncateExcerpt(findingsPositive.clause)}") while Impression negates it ("${truncateExcerpt(impressionNegated.clause)}"). Please confirm this is intended.`;
        pushUnique({
          id,
          signature: makeSignature(id, detail),
          category: 'negation_contradiction',
          severity: 'verify',
          title: `Verify "${finding.term}" between Findings and Impression`,
          detail,
          section: 'Impression',
          matchedTerm: finding.term,
          blockIndex: impressionNegated.blockIndex,
        });
      }
    }
  }

  // 6b. Soft review notes (completeness & blank captions — never nag on untouched templates)
  const findingsCharCount = extracted.findingsLines
    .map((l) => l.text.trim())
    .join(' ')
    .trim().length;
  const impressionCharCount = extracted.impressionLines
    .map((l) => l.text.trim())
    .join(' ')
    .trim().length;

  if (findingsCharCount >= 20 && impressionCharCount === 0) {
    const id = 'empty-impression';
    const detail =
      'Findings contain clinical text, but the Impression section is currently empty. Consider adding a concise summary before signing.';
    pushUnique({
      id,
      signature: makeSignature(id, 'empty-impression'),
      category: 'completeness',
      severity: 'note',
      title: 'Impression section is empty',
      detail,
      section: 'Impression',
      matchedTerm: 'Impression',
      blockIndex:
        extracted.impressionHeadingBlockIndex ?? Math.max(0, doc.content.length - 1),
    });
  }

  for (const blank of extracted.blankCaptions) {
    const id = `blank-caption-${blank.imageId}-${blank.index}`;
    const detail = `Key image #${blank.index} has no caption. Adding a short finding description helps referring clinicians interpret the figure.`;
    pushUnique({
      id,
      signature: makeSignature(id, id),
      category: 'completeness',
      severity: 'note',
      title: `Key image #${blank.index} caption is blank`,
      detail,
      section: `Key image #${blank.index}`,
      matchedTerm: 'Caption',
      blockIndex: blank.blockIndex,
      imageId: blank.imageId,
    });
  }

  return issues;
}
