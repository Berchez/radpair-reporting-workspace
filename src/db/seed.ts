import { config as loadEnv } from 'dotenv';
import { eq } from 'drizzle-orm';
import type {
  Modality,
  PatientSex,
  ReportDocument,
  ReportStatus,
  StudyLaterality,
} from '@/lib/types';
import { getDb, type AppDatabase } from './index';
import { reports, studies, studyImages } from './schema';

loadEnv({ path: '.env.local' });
loadEnv();

interface SeedImage {
  id: string;
  sortOrder: number;
  seriesLabel: string;
  imageUrl: string;
  width: number;
  height: number;
  defaultCaption: string;
}

export interface SeedStudyBundle {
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
  studyDate: Date;
  images: SeedImage[];
  report: {
    id: string;
    status: ReportStatus;
    version: number;
    signedAt: Date | null;
    updatedAt: Date;
    content: ReportDocument;
  };
}

function templateDoc(indication: string): ReportDocument {
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Clinical indication' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: indication }],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Findings' }],
      },
      {
        type: 'paragraph',
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Impression' }],
      },
      {
        type: 'paragraph',
      },
    ],
  };
}

export const SEED_STUDIES: SeedStudyBundle[] = [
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
    clinicalIndication: 'Right medial knee pain and locking after twisting injury.',
    studyDate: new Date('2026-12-18T14:10:00Z'),
    images: [
      { id: 'img-01-1', sortOrder: 1, seriesLabel: 'Sagittal T2 FS', imageUrl: '/studies/study-01-1.svg', width: 600, height: 600, defaultCaption: 'Oblique tear of the posterior horn of the right medial meniscus.' },
      { id: 'img-01-2', sortOrder: 2, seriesLabel: 'Coronal PD FS', imageUrl: '/studies/study-01-2.svg', width: 600, height: 600, defaultCaption: 'Mild medial compartment marrow edema with intact MCL.' },
      { id: 'img-01-3', sortOrder: 3, seriesLabel: 'Axial T2', imageUrl: '/studies/study-01-3.svg', width: 600, height: 600, defaultCaption: 'Small suprapatellar joint effusion.' },
      { id: 'img-01-4', sortOrder: 4, seriesLabel: 'Sagittal T1', imageUrl: '/studies/study-01-4.svg', width: 600, height: 600, defaultCaption: 'Intact anterior and posterior cruciate ligaments.' },
    ],
    report: {
      id: 'rep-01',
      status: 'draft',
      version: 2,
      signedAt: null,
      updatedAt: new Date('2026-12-18T15:02:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Right medial knee pain and locking after twisting injury.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'There is a horizontal oblique tear involving the posterior horn of the ' },
              { type: 'text', text: 'right medial meniscus', marks: [{ type: 'bold' }] },
              { type: 'text', text: ' extending to the inferior articular surface. The lateral meniscus is intact.' },
            ],
          },
          {
            type: 'keyImage',
            attrs: {
              imageId: 'img-01-1',
              caption: 'Sagittal T2 FS: posterior horn right medial meniscal tear.',
            },
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'The anterior and posterior cruciate ligaments and collateral ligaments are intact. Small joint effusion is present without loose body.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'orderedList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Oblique tear of the posterior horn of the left medial meniscus.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Small joint effusion; intact cruciate and collateral ligaments.' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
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
    description: 'XR Chest 2 Views (PA and Lateral)',
    clinicalIndication: 'Productive cough and low-grade fever for 5 days. Evaluate for pneumonia.',
    studyDate: new Date('2026-12-18T14:45:00Z'),
    images: [
      { id: 'img-02-1', sortOrder: 1, seriesLabel: 'PA Chest', imageUrl: '/studies/study-02-1.svg', width: 600, height: 600, defaultCaption: 'Patchy right lower lobe airspace opacity.' },
      { id: 'img-02-2', sortOrder: 2, seriesLabel: 'Lateral Chest', imageUrl: '/studies/study-02-2.svg', width: 600, height: 600, defaultCaption: 'Posterior lower lobe consolidation without large effusion.' },
      { id: 'img-02-3', sortOrder: 3, seriesLabel: 'PA Apical Detail', imageUrl: '/studies/study-02-3.svg', width: 600, height: 600, defaultCaption: 'Clear bilateral lung apices; no pneumothorax.' },
    ],
    report: {
      id: 'rep-02',
      status: 'unread',
      version: 1,
      signedAt: null,
      updatedAt: new Date('2026-12-18T14:45:00Z'),
      content: templateDoc('Productive cough and low-grade fever for 5 days. Evaluate for pneumonia.'),
    },
  },
  {
    id: 'study-03',
    accessionNumber: 'ACC-2026-0103',
    patientName: 'Priya Nair',
    patientMrn: 'MRN-619340',
    patientAge: 36,
    patientSex: 'F',
    modality: 'MRI',
    bodyPart: 'Brain',
    laterality: 'none',
    description: 'MRI Brain without contrast',
    clinicalIndication: 'Recurrent migraine with visual aura; rule out intracranial mass or demyelination.',
    studyDate: new Date('2026-12-18T13:30:00Z'),
    images: [
      { id: 'img-03-1', sortOrder: 1, seriesLabel: 'Axial FLAIR', imageUrl: '/studies/study-03-1.svg', width: 600, height: 600, defaultCaption: 'Punctate nonspecific left frontal subcortical FLAIR hyperintensity.' },
      { id: 'img-03-2', sortOrder: 2, seriesLabel: 'Axial DWI b1000', imageUrl: '/studies/study-03-2.svg', width: 600, height: 600, defaultCaption: 'No restricted diffusion to suggest acute ischemia.' },
      { id: 'img-03-3', sortOrder: 3, seriesLabel: 'Sagittal T1', imageUrl: '/studies/study-03-3.svg', width: 600, height: 600, defaultCaption: 'Normal midline structures and cerebellar tonsillar position.' },
      { id: 'img-03-4', sortOrder: 4, seriesLabel: 'Coronal T2', imageUrl: '/studies/study-03-4.svg', width: 600, height: 600, defaultCaption: 'Symmetric ventricular caliber without mass effect.' },
    ],
    report: {
      id: 'rep-03',
      status: 'unread',
      version: 1,
      signedAt: null,
      updatedAt: new Date('2026-12-18T13:30:00Z'),
      content: templateDoc('Recurrent migraine with visual aura; rule out intracranial mass or demyelination.'),
    },
  },
  {
    id: 'study-04',
    accessionNumber: 'ACC-2026-0104',
    patientName: 'Daniel Okafor',
    patientMrn: 'MRN-208411',
    patientAge: 51,
    patientSex: 'M',
    modality: 'XR',
    bodyPart: 'Left Shoulder',
    laterality: 'left',
    description: 'XR Left Shoulder 3 Views',
    clinicalIndication: 'Chronic left shoulder impingement and overhead pain.',
    studyDate: new Date('2026-12-18T12:20:00Z'),
    images: [
      { id: 'img-04-1', sortOrder: 1, seriesLabel: 'AP External Rotation', imageUrl: '/studies/study-04-1.svg', width: 600, height: 600, defaultCaption: 'Mild subacromial spurring and greater tuberosity sclerosis.' },
      { id: 'img-04-2', sortOrder: 2, seriesLabel: 'AP Internal Rotation', imageUrl: '/studies/study-04-2.svg', width: 600, height: 600, defaultCaption: 'Preserved glenohumeral joint alignment.' },
      { id: 'img-04-3', sortOrder: 3, seriesLabel: 'Scapular Y View', imageUrl: '/studies/study-04-3.svg', width: 600, height: 600, defaultCaption: 'Humeral head centered in glenoid; no dislocation.' },
    ],
    report: {
      id: 'rep-04',
      status: 'draft',
      version: 2,
      signedAt: null,
      updatedAt: new Date('2026-12-18T13:05:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Chronic left shoulder impingement and overhead pain.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'No acute fracture or dislocation of the left shoulder. Mild degenerative narrowing of the acromioclavicular joint with small inferior osteophyte.' }],
          },
          {
            type: 'keyImage',
            attrs: {
              imageId: 'img-04-1',
              caption: 'AP external rotation showing mild left AC joint osteophytosis.',
            },
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'No acute left shoulder fracture. Mild acromioclavicular osteoarthritis.' }],
          },
        ],
      },
    },
  },
  {
    id: 'study-05',
    accessionNumber: 'ACC-2026-0105',
    patientName: 'Hannah Lindqvist',
    patientMrn: 'MRN-774902',
    patientAge: 64,
    patientSex: 'F',
    modality: 'CT',
    bodyPart: 'Abdomen and Pelvis',
    laterality: 'none',
    description: 'CT Abdomen and Pelvis with IV contrast',
    clinicalIndication: 'Right upper quadrant pain and elevated alkaline phosphatase.',
    studyDate: new Date('2026-12-18T11:50:00Z'),
    images: [
      { id: 'img-05-1', sortOrder: 1, seriesLabel: 'Axial Portal Venous — Upper', imageUrl: '/studies/study-05-1.svg', width: 600, height: 600, defaultCaption: 'Simple 1.4 cm hepatic cyst in segment VII; no biliary dilation.' },
      { id: 'img-05-2', sortOrder: 2, seriesLabel: 'Axial Portal Venous — Mid', imageUrl: '/studies/study-05-2.svg', width: 600, height: 600, defaultCaption: 'Symmetric renal enhancement without hydronephrosis.' },
      { id: 'img-05-3', sortOrder: 3, seriesLabel: 'Axial Pelvis', imageUrl: '/studies/study-05-3.svg', width: 600, height: 600, defaultCaption: 'Unremarkable pelvic viscera; no free fluid.' },
      { id: 'img-05-4', sortOrder: 4, seriesLabel: 'Coronal Reformatted', imageUrl: '/studies/study-05-4.svg', width: 600, height: 600, defaultCaption: 'Normal bowel caliber without obstruction.' },
    ],
    report: {
      id: 'rep-05',
      status: 'unread',
      version: 1,
      signedAt: null,
      updatedAt: new Date('2026-12-18T11:50:00Z'),
      content: templateDoc('Right upper quadrant pain and elevated alkaline phosphatase.'),
    },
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
    clinicalIndication: 'Low back pain radiating to the left posterior thigh for 6 weeks.',
    studyDate: new Date('2026-12-18T09:15:00Z'),
    images: [
      { id: 'img-06-1', sortOrder: 1, seriesLabel: 'Sagittal T2', imageUrl: '/studies/study-06-1.svg', width: 600, height: 600, defaultCaption: 'L4-L5 disc desiccation with posterior protrusion.' },
      { id: 'img-06-2', sortOrder: 2, seriesLabel: 'Sagittal T1', imageUrl: '/studies/study-06-2.svg', width: 600, height: 600, defaultCaption: 'Normal vertebral body alignment and marrow signal.' },
      { id: 'img-06-3', sortOrder: 3, seriesLabel: 'Axial T2 L4-L5', imageUrl: '/studies/study-06-3.svg', width: 600, height: 600, defaultCaption: 'Left paracentral disc protrusion contacting the traversing left L5 nerve root.' },
      { id: 'img-06-4', sortOrder: 4, seriesLabel: 'Axial T2 L5-S1', imageUrl: '/studies/study-06-4.svg', width: 600, height: 600, defaultCaption: 'Mild facet arthropathy without significant canal stenosis.' },
    ],
    report: {
      id: 'rep-06',
      status: 'signed',
      version: 4,
      signedAt: new Date('2026-12-18T10:42:00Z'),
      updatedAt: new Date('2026-12-18T10:42:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Low back pain radiating to the left posterior thigh for 6 weeks.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Normal lumbar lordosis and vertebral body heights. The conus medullaris terminates normally at L1. No compression deformity or suspicious osseous lesion.' }],
          },
          {
            type: 'keyImage',
            attrs: {
              imageId: 'img-06-1',
              caption: 'Sagittal T2 demonstrating L4-L5 intervertebral disc desiccation and posterior protrusion.',
            },
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'At L4-L5, there is a left paracentral disc protrusion measuring 5 mm in AP dimension resulting in mild central canal narrowing and abutment of the traversing left L5 nerve root in the lateral recess.' }],
          },
          {
            type: 'keyImage',
            attrs: {
              imageId: 'img-06-3',
              caption: 'Axial T2 at L4-L5 showing left lateral recess narrowing.',
            },
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'orderedList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'L4-L5 left paracentral disc protrusion contacting the traversing left L5 nerve root.' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'No acute fracture or high-grade central spinal stenosis.' }],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  },
  {
    id: 'study-07',
    accessionNumber: 'ACC-2026-0107',
    patientName: 'Grace Takahashi',
    patientMrn: 'MRN-881205',
    patientAge: 29,
    patientSex: 'F',
    modality: 'CT',
    bodyPart: 'Cervical Spine',
    laterality: 'none',
    description: 'CT Cervical Spine without contrast',
    clinicalIndication: 'Motor vehicle collision; midline cervical tenderness.',
    studyDate: new Date('2026-12-18T11:10:00Z'),
    images: [
      { id: 'img-07-1', sortOrder: 1, seriesLabel: 'Sagittal Bone Window', imageUrl: '/studies/study-07-1.svg', width: 600, height: 600, defaultCaption: 'Maintained anterior, posterior, and spinolaminar lines.' },
      { id: 'img-07-2', sortOrder: 2, seriesLabel: 'Axial C5-C6', imageUrl: '/studies/study-07-2.svg', width: 600, height: 600, defaultCaption: 'Intact C5 vertebral body, pedicles, and facet joints.' },
      { id: 'img-07-3', sortOrder: 3, seriesLabel: 'Coronal Reformatted', imageUrl: '/studies/study-07-3.svg', width: 600, height: 600, defaultCaption: 'Symmetric atlantoaxial alignment; intact odontoid process.' },
    ],
    report: {
      id: 'rep-07',
      status: 'draft',
      version: 2,
      signedAt: null,
      updatedAt: new Date('2026-12-18T11:38:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Motor vehicle collision; midline cervical tenderness.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Straightening of the normal cervical lordosis, likely positional or secondary to muscle spasm. Craniocervical junction is intact with normal atlantodental interval. No acute cervical fracture or subluxation.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'No acute cervical spine fracture or malalignment.' }],
          },
        ],
      },
    },
  },
  {
    id: 'study-08',
    accessionNumber: 'ACC-2026-0108',
    patientName: 'Tomasz Kowalski',
    patientMrn: 'MRN-145922',
    patientAge: 33,
    patientSex: 'M',
    modality: 'XR',
    bodyPart: 'Right Ankle',
    laterality: 'right',
    description: 'XR Right Ankle 3 Views',
    clinicalIndication: 'Right ankle inversion injury playing soccer; lateral malleolar swelling.',
    studyDate: new Date('2026-12-18T15:20:00Z'),
    images: [
      { id: 'img-08-1', sortOrder: 1, seriesLabel: 'AP Ankle', imageUrl: '/studies/study-08-1.svg', width: 600, height: 600, defaultCaption: 'Lateral malleolar soft tissue swelling without displaced fracture.' },
      { id: 'img-08-2', sortOrder: 2, seriesLabel: 'Mortise View', imageUrl: '/studies/study-08-2.svg', width: 600, height: 600, defaultCaption: 'Symmetric ankle mortise and intact syndesmosis.' },
      { id: 'img-08-3', sortOrder: 3, seriesLabel: 'Lateral Ankle', imageUrl: '/studies/study-08-3.svg', width: 600, height: 600, defaultCaption: 'Small tibiotalar joint effusion; intact calcaneus.' },
    ],
    report: {
      id: 'rep-08',
      status: 'unread',
      version: 1,
      signedAt: null,
      updatedAt: new Date('2026-12-18T15:20:00Z'),
      content: templateDoc('Right ankle inversion injury playing soccer; lateral malleolar swelling.'),
    },
  },
  {
    id: 'study-09',
    accessionNumber: 'ACC-2026-0109',
    patientName: 'Nadia Al-Mansoor',
    patientMrn: 'MRN-663109',
    patientAge: 55,
    patientSex: 'F',
    modality: 'MRI',
    bodyPart: 'Left Hip',
    laterality: 'left',
    description: 'MRI Left Hip without contrast',
    clinicalIndication: 'Progressive left groin pain; evaluate for labral tear or osteonecrosis.',
    studyDate: new Date('2026-12-18T10:15:00Z'),
    images: [
      { id: 'img-09-1', sortOrder: 1, seriesLabel: 'Coronal STIR', imageUrl: '/studies/study-09-1.svg', width: 600, height: 600, defaultCaption: 'Mild left gluteus medius tendinopathy without marrow edema.' },
      { id: 'img-09-2', sortOrder: 2, seriesLabel: 'Coronal T1', imageUrl: '/studies/study-09-2.svg', width: 600, height: 600, defaultCaption: 'Spherical left femoral head; no subchondral collapse.' },
      { id: 'img-09-3', sortOrder: 3, seriesLabel: 'Axial Oblique PD', imageUrl: '/studies/study-09-3.svg', width: 600, height: 600, defaultCaption: 'Small anterosuperior left acetabular labral tear.' },
    ],
    report: {
      id: 'rep-09',
      status: 'draft',
      version: 2,
      signedAt: null,
      updatedAt: new Date('2026-12-18T12:12:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Progressive left groin pain; evaluate for labral tear or osteonecrosis.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'The left femoral head maintains normal sphericity and marrow signal without evidence of avascular necrosis. Subtle linear increased signal traverses the anterosuperior left acetabular labrum.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Small anterosuperior left acetabular labral tear. No femoral head osteonecrosis.' }],
          },
        ],
      },
    },
  },
  {
    id: 'study-10',
    accessionNumber: 'ACC-2026-0110',
    patientName: 'Arthur Pendelton',
    patientMrn: 'MRN-904517',
    patientAge: 72,
    patientSex: 'M',
    modality: 'XR',
    bodyPart: 'Chest',
    laterality: 'none',
    description: 'XR Chest Portable AP',
    clinicalIndication: 'Post-operative day 1 monitoring; evaluate endotracheal tube and lung expansion.',
    studyDate: new Date('2026-12-18T08:05:00Z'),
    images: [
      { id: 'img-10-1', sortOrder: 1, seriesLabel: 'Portable AP Chest', imageUrl: '/studies/study-10-1.svg', width: 600, height: 600, defaultCaption: 'Mild bibasilar atelectasis without pneumothorax.' },
      { id: 'img-10-2', sortOrder: 2, seriesLabel: 'Right Lung Base Detail', imageUrl: '/studies/study-10-2.svg', width: 600, height: 600, defaultCaption: 'Small blunting of the right costophrenic sulcus.' },
      { id: 'img-10-3', sortOrder: 3, seriesLabel: 'Mediastinal Contrast View', imageUrl: '/studies/study-10-3.svg', width: 600, height: 600, defaultCaption: 'Stable cardiomediastinal contour.' },
    ],
    report: {
      id: 'rep-10',
      status: 'signed',
      version: 3,
      signedAt: new Date('2026-12-18T08:48:00Z'),
      updatedAt: new Date('2026-12-18T08:48:00Z'),
      content: {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Clinical indication' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Post-operative day 1 monitoring; evaluate lung expansion.' }],
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Findings' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Low lung volumes with mild linear bibasilar atelectasis and trace right pleural effusion. No pneumothorax. Cardiomediastinal silhouette is stable.' }],
          },
          {
            type: 'keyImage',
            attrs: {
              imageId: 'img-10-1',
              caption: 'Portable AP chest: mild bibasilar atelectasis, no pneumothorax.',
            },
          },
          {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Impression' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Mild bibasilar atelectasis and trace right pleural effusion. No pneumothorax.' }],
          },
        ],
      },
    },
  },
];

export async function seedDatabase(
  db: AppDatabase = getDb(),
  options: { resetReports?: boolean } = {},
): Promise<void> {
  const { resetReports = false } = options;

  for (const study of SEED_STUDIES) {
    await db
      .insert(studies)
      .values({
        id: study.id,
        accessionNumber: study.accessionNumber,
        patientName: study.patientName,
        patientMrn: study.patientMrn,
        patientAge: study.patientAge,
        patientSex: study.patientSex,
        modality: study.modality,
        bodyPart: study.bodyPart,
        laterality: study.laterality,
        description: study.description,
        clinicalIndication: study.clinicalIndication,
        studyDate: study.studyDate,
      })
      .onConflictDoNothing({ target: studies.id });

    for (const img of study.images) {
      await db
        .insert(studyImages)
        .values({
          id: img.id,
          studyId: study.id,
          sortOrder: img.sortOrder,
          seriesLabel: img.seriesLabel,
          imageUrl: img.imageUrl,
          width: img.width,
          height: img.height,
          defaultCaption: img.defaultCaption,
        })
        .onConflictDoNothing({ target: studyImages.id });
    }

    await db
      .insert(reports)
      .values({
        id: study.report.id,
        studyId: study.id,
        status: study.report.status,
        content: study.report.content,
        version: study.report.version,
        signedAt: study.report.signedAt,
        updatedAt: study.report.updatedAt,
      })
      .onConflictDoNothing({ target: reports.studyId });

    if (resetReports) {
      await db
        .update(reports)
        .set({
          status: study.report.status,
          content: study.report.content,
          version: study.report.version,
          signedAt: study.report.signedAt,
          updatedAt: study.report.updatedAt,
        })
        .where(eq(reports.studyId, study.id));
    }
  }
}
