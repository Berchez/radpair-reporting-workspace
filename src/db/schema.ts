import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  Modality,
  PatientSex,
  ReportDocument,
  ReportStatus,
  StudyLaterality,
} from '@/lib/types';

export const studies = pgTable('studies', {
  id: text('id').primaryKey(),
  accessionNumber: text('accession_number').notNull().unique(),
  patientName: text('patient_name').notNull(),
  patientMrn: text('patient_mrn').notNull(),
  patientAge: integer('patient_age').notNull(),
  patientSex: text('patient_sex').$type<PatientSex>().notNull(),
  modality: text('modality').$type<Modality>().notNull(),
  bodyPart: text('body_part').notNull(),
  laterality: text('laterality').$type<StudyLaterality>().notNull(),
  description: text('description').notNull(),
  clinicalIndication: text('clinical_indication').notNull(),
  studyDate: timestamp('study_date', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const studyImages = pgTable(
  'study_images',
  {
    id: text('id').primaryKey(),
    studyId: text('study_id')
      .notNull()
      .references(() => studies.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    seriesLabel: text('series_label').notNull(),
    imageUrl: text('image_url').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    defaultCaption: text('default_caption').notNull(),
  },
  (table) => [index('study_images_study_id_idx').on(table.studyId)],
);

export const reports = pgTable('reports', {
  id: text('id').primaryKey(),
  studyId: text('study_id')
    .notNull()
    .unique()
    .references(() => studies.id, { onDelete: 'cascade' }),
  status: text('status').$type<ReportStatus>().notNull().default('unread'),
  content: jsonb('content').$type<ReportDocument>().notNull(),
  version: integer('version').notNull().default(1),
  signedAt: timestamp('signed_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});
