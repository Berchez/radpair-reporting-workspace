export type ReportStatus = 'unread' | 'draft' | 'signed';
export type StudyLaterality = 'left' | 'right' | 'bilateral' | 'none';
export type Modality = 'XR' | 'MRI' | 'CT' | 'US';
export type PatientSex = 'F' | 'M' | 'O';

export type AllowedMarkType = 'bold' | 'italic' | 'underline';

export interface ReportMark {
  type: AllowedMarkType;
}

export interface ReportTextNode {
  type: 'text';
  text: string;
  marks?: ReportMark[];
}

export interface ReportHardBreakNode {
  type: 'hardBreak';
}

export type ReportInlineNode = ReportTextNode | ReportHardBreakNode;

export interface KeyImageAttrs {
  imageId: string;
  caption: string;
}

export interface ReportKeyImageNode {
  type: 'keyImage';
  attrs: KeyImageAttrs;
}

export interface ReportParagraphNode {
  type: 'paragraph';
  content?: ReportInlineNode[];
}

export interface ReportHeadingNode {
  type: 'heading';
  attrs: {
    level: 2 | 3;
  };
  content?: ReportInlineNode[];
}

export interface ReportListItemNode {
  type: 'listItem';
  content: Array<ReportParagraphNode | ReportBulletListNode | ReportOrderedListNode>;
}

export interface ReportBulletListNode {
  type: 'bulletList';
  content: ReportListItemNode[];
}

export interface ReportOrderedListNode {
  type: 'orderedList';
  attrs?: {
    start?: number;
  };
  content: ReportListItemNode[];
}

export type ReportBlockNode =
  | ReportParagraphNode
  | ReportHeadingNode
  | ReportBulletListNode
  | ReportOrderedListNode
  | ReportKeyImageNode;

export interface ReportDocument {
  type: 'doc';
  content: ReportBlockNode[];
}

export interface StudyImage {
  id: string;
  studyId: string;
  sortOrder: number;
  seriesLabel: string;
  imageUrl: string;
  width: number;
  height: number;
  defaultCaption: string;
}

export interface ReportRecord {
  id: string;
  studyId: string;
  status: ReportStatus;
  content: ReportDocument;
  version: number;
  signedAt: string | null;
  updatedAt: string;
}

export interface StudyPreviewImage {
  id: string;
  seriesLabel: string;
  imageUrl: string;
}

export interface StudyListItem {
  id: string;
  accessionNumber: string;
  patientName: string;
  patientMrn: string;
  patientAge: number;
  patientSex: PatientSex;
  modality: Modality;
  bodyPart: string;
  laterality: StudyLaterality;
  description: string;
  clinicalIndication: string;
  studyDate: string;
  imageCount: number;
  previewImages: StudyPreviewImage[];
  reportStatus: ReportStatus;
  reportVersion: number;
  reportUpdatedAt: string;
  reportSignedAt: string | null;
}

export interface StudyDetail {
  id: string;
  accessionNumber: string;
  patientName: string;
  patientMrn: string;
  patientAge: number;
  patientSex: PatientSex;
  modality: Modality;
  bodyPart: string;
  laterality: StudyLaterality;
  description: string;
  clinicalIndication: string;
  studyDate: string;
}

export interface StudyDetailResponse {
  study: StudyDetail;
  images: StudyImage[];
  report: ReportRecord;
}

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  latestReport?: ReportRecord;
}

export interface LateralityIssue {
  id: string;
  kind: 'study_mismatch' | 'section_contradiction' | 'caption_mismatch';
  severity: 'warning';
  title: string;
  detail: string;
  section: string;
  matchedTerm: string;
  expectedSide: 'left' | 'right';
  blockIndex?: number;
  imageId?: string;
}

export type ClinicalCheckCategory =
  | 'laterality'
  | 'anatomy'
  | 'sex_anatomy'
  | 'modality_contrast'
  | 'negation_contradiction'
  | 'completeness';

export type ClinicalCheckSeverity = 'verify' | 'note';

export interface ClinicalCheckIssue {
  id: string;
  signature: string;
  category: ClinicalCheckCategory;
  severity: ClinicalCheckSeverity;
  title: string;
  detail: string;
  section: string;
  matchedTerm: string;
  blockIndex: number;
  imageId?: string;
}
