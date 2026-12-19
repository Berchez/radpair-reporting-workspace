import fs from 'node:fs';
import path from 'node:path';

interface ImageSpec {
  filename: string;
  anatomy:
    | 'knee'
    | 'chest'
    | 'brain'
    | 'shoulder'
    | 'abdomen'
    | 'lumbar'
    | 'cervical'
    | 'ankle'
    | 'hip';
  variant: number;
  modality: string;
  seriesLabel: string;
  orientationLeft: string;
  orientationRight: string;
  sliceLabel: string;
  findingHighlight?: { cx: number; cy: number; rx: number; ry: number };
}

const IMAGE_SPECS: ImageSpec[] = [
  // Study 01: Right Knee MRI
  { filename: 'study-01-1.svg', anatomy: 'knee', variant: 0, modality: 'MRI', seriesLabel: 'Sagittal T2 FS', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'SL 14/28  TE 68', findingHighlight: { cx: 342, cy: 312, rx: 28, ry: 18 } },
  { filename: 'study-01-2.svg', anatomy: 'knee', variant: 1, modality: 'MRI', seriesLabel: 'Coronal PD FS', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 11/24  TE 34', findingHighlight: { cx: 266, cy: 308, rx: 24, ry: 14 } },
  { filename: 'study-01-3.svg', anatomy: 'knee', variant: 2, modality: 'MRI', seriesLabel: 'Axial T2', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 18/32  TE 72' },
  { filename: 'study-01-4.svg', anatomy: 'knee', variant: 3, modality: 'MRI', seriesLabel: 'Sagittal T1', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'SL 13/28  TE 14' },

  // Study 02: Chest XR 2 Views
  { filename: 'study-02-1.svg', anatomy: 'chest', variant: 0, modality: 'XR', seriesLabel: 'PA Chest', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '120 kVp  2.5 mAs', findingHighlight: { cx: 222, cy: 368, rx: 46, ry: 34 } },
  { filename: 'study-02-2.svg', anatomy: 'chest', variant: 1, modality: 'XR', seriesLabel: 'Lateral Chest', orientationLeft: 'A', orientationRight: 'P', sliceLabel: '120 kVp  4.0 mAs' },
  { filename: 'study-02-3.svg', anatomy: 'chest', variant: 2, modality: 'XR', seriesLabel: 'PA Apical Detail', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '115 kVp  2.0 mAs' },

  // Study 03: Brain MRI
  { filename: 'study-03-1.svg', anatomy: 'brain', variant: 0, modality: 'MRI', seriesLabel: 'Axial FLAIR', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 16/28  TI 2500', findingHighlight: { cx: 368, cy: 268, rx: 24, ry: 18 } },
  { filename: 'study-03-2.svg', anatomy: 'brain', variant: 1, modality: 'MRI', seriesLabel: 'Axial DWI b1000', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 16/28  b=1000' },
  { filename: 'study-03-3.svg', anatomy: 'brain', variant: 2, modality: 'MRI', seriesLabel: 'Sagittal T1', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'SL 12/24  TE 11' },
  { filename: 'study-03-4.svg', anatomy: 'brain', variant: 3, modality: 'MRI', seriesLabel: 'Coronal T2', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 14/26  TE 95' },

  // Study 04: Left Shoulder XR
  { filename: 'study-04-1.svg', anatomy: 'shoulder', variant: 0, modality: 'XR', seriesLabel: 'AP External Rotation', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '70 kVp  12 mAs', findingHighlight: { cx: 356, cy: 248, rx: 26, ry: 18 } },
  { filename: 'study-04-2.svg', anatomy: 'shoulder', variant: 1, modality: 'XR', seriesLabel: 'AP Internal Rotation', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '70 kVp  12 mAs' },
  { filename: 'study-04-3.svg', anatomy: 'shoulder', variant: 2, modality: 'XR', seriesLabel: 'Scapular Y View', orientationLeft: 'A', orientationRight: 'P', sliceLabel: '72 kVp  14 mAs' },

  // Study 05: CT Abdomen & Pelvis
  { filename: 'study-05-1.svg', anatomy: 'abdomen', variant: 0, modality: 'CT', seriesLabel: 'Axial Portal Venous — Upper', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 42/180  W400 L40', findingHighlight: { cx: 218, cy: 262, rx: 32, ry: 24 } },
  { filename: 'study-05-2.svg', anatomy: 'abdomen', variant: 1, modality: 'CT', seriesLabel: 'Axial Portal Venous — Mid', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 86/180  W400 L40' },
  { filename: 'study-05-3.svg', anatomy: 'abdomen', variant: 2, modality: 'CT', seriesLabel: 'Axial Pelvis', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 144/180  W400 L40' },
  { filename: 'study-05-4.svg', anatomy: 'abdomen', variant: 3, modality: 'CT', seriesLabel: 'Coronal Reformatted', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'MPR 3mm  W400 L40' },

  // Study 06: MRI Lumbar Spine (Signed)
  { filename: 'study-06-1.svg', anatomy: 'lumbar', variant: 0, modality: 'MRI', seriesLabel: 'Sagittal T2', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'SL 08/15  TE 102', findingHighlight: { cx: 318, cy: 368, rx: 28, ry: 18 } },
  { filename: 'study-06-2.svg', anatomy: 'lumbar', variant: 1, modality: 'MRI', seriesLabel: 'Sagittal T1', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'SL 08/15  TE 12' },
  { filename: 'study-06-3.svg', anatomy: 'lumbar', variant: 2, modality: 'MRI', seriesLabel: 'Axial T2 L4-L5', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 04/06  TE 98', findingHighlight: { cx: 300, cy: 306, rx: 24, ry: 16 } },
  { filename: 'study-06-4.svg', anatomy: 'lumbar', variant: 3, modality: 'MRI', seriesLabel: 'Axial T2 L5-S1', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 03/06  TE 98' },

  // Study 07: CT Cervical Spine
  { filename: 'study-07-1.svg', anatomy: 'cervical', variant: 0, modality: 'CT', seriesLabel: 'Sagittal Bone Window', orientationLeft: 'A', orientationRight: 'P', sliceLabel: 'MPR 2mm  W1800 L400' },
  { filename: 'study-07-2.svg', anatomy: 'cervical', variant: 1, modality: 'CT', seriesLabel: 'Axial C5-C6', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 54/110  W1800 L400', findingHighlight: { cx: 334, cy: 304, rx: 22, ry: 16 } },
  { filename: 'study-07-3.svg', anatomy: 'cervical', variant: 2, modality: 'CT', seriesLabel: 'Coronal Reformatted', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'MPR 2mm  W1800 L400' },

  // Study 08: Right Ankle XR
  { filename: 'study-08-1.svg', anatomy: 'ankle', variant: 0, modality: 'XR', seriesLabel: 'AP Ankle', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '60 kVp  5.0 mAs', findingHighlight: { cx: 246, cy: 354, rx: 24, ry: 18 } },
  { filename: 'study-08-2.svg', anatomy: 'ankle', variant: 1, modality: 'XR', seriesLabel: 'Mortise View', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '60 kVp  5.0 mAs' },
  { filename: 'study-08-3.svg', anatomy: 'ankle', variant: 2, modality: 'XR', seriesLabel: 'Lateral Ankle', orientationLeft: 'A', orientationRight: 'P', sliceLabel: '60 kVp  4.5 mAs' },

  // Study 09: Left Hip MRI
  { filename: 'study-09-1.svg', anatomy: 'hip', variant: 0, modality: 'MRI', seriesLabel: 'Coronal STIR', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 12/22  TI 150', findingHighlight: { cx: 372, cy: 288, rx: 32, ry: 22 } },
  { filename: 'study-09-2.svg', anatomy: 'hip', variant: 1, modality: 'MRI', seriesLabel: 'Coronal T1', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 12/22  TE 14' },
  { filename: 'study-09-3.svg', anatomy: 'hip', variant: 2, modality: 'MRI', seriesLabel: 'Axial Oblique PD', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'SL 09/20  TE 32' },

  // Study 10: Portable Chest XR (Signed)
  { filename: 'study-10-1.svg', anatomy: 'chest', variant: 3, modality: 'XR', seriesLabel: 'Portable AP Chest', orientationLeft: 'R', orientationRight: 'L', sliceLabel: '95 kVp  3.2 mAs', findingHighlight: { cx: 215, cy: 382, rx: 48, ry: 32 } },
  { filename: 'study-10-2.svg', anatomy: 'chest', variant: 0, modality: 'XR', seriesLabel: 'Right Lung Base Detail', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'Zoom 1.5x' },
  { filename: 'study-10-3.svg', anatomy: 'chest', variant: 2, modality: 'XR', seriesLabel: 'Mediastinal Contrast View', orientationLeft: 'R', orientationRight: 'L', sliceLabel: 'W/L Adjusted' },
];

function renderAnatomy(anatomy: ImageSpec['anatomy'], variant: number): string {
  const shiftX = (variant % 3 - 1) * 6;
  const contrastOffset = variant * 8;
  const boneLight = `rgb(${198 - contrastOffset}, ${202 - contrastOffset}, ${208 - contrastOffset})`;
  const boneMid = `rgb(${132 - contrastOffset}, ${138 - contrastOffset}, ${146 - contrastOffset})`;
  const tissue = `rgb(${78 + variant * 6}, ${82 + variant * 6}, ${90 + variant * 6})`;
  const darkAir = `rgb(${24 + variant * 3}, ${27 + variant * 3}, ${32 + variant * 3})`;

  switch (anatomy) {
    case 'chest':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Thoracic cage soft tissue -->
          <ellipse cx="300" cy="300" rx="208" ry="222" fill="${tissue}" opacity="0.34" />
          <!-- Left & Right lung fields -->
          <path d="M 186 142 C 132 184, 118 320, 134 426 C 186 410, 240 404, 268 416 C 272 310, 266 196, 242 138 Z" fill="${darkAir}" stroke="${boneMid}" stroke-width="2" />
          <path d="M 414 142 C 468 184, 482 320, 466 426 C 414 410, 360 404, 332 416 C 328 310, 334 196, 358 138 Z" fill="${darkAir}" stroke="${boneMid}" stroke-width="2" />
          <!-- Ribs -->
          ${[168, 204, 240, 276, 312, 348, 384].map((y, i) => `
            <path d="M ${144 + i * 2} ${y} Q 220 ${y - 16} 288 ${y + 6}" fill="none" stroke="${boneLight}" stroke-width="6" opacity="0.22" stroke-linecap="round" />
            <path d="M ${456 - i * 2} ${y} Q 380 ${y - 16} 312 ${y + 6}" fill="none" stroke="${boneLight}" stroke-width="6" opacity="0.22" stroke-linecap="round" />
          `).join('')}
          <!-- Clavicles -->
          <path d="M 150 144 Q 224 128 286 154" fill="none" stroke="${boneLight}" stroke-width="9" opacity="0.58" stroke-linecap="round" />
          <path d="M 450 144 Q 376 128 314 154" fill="none" stroke="${boneLight}" stroke-width="9" opacity="0.58" stroke-linecap="round" />
          <!-- Spine & mediastinum -->
          <rect x="282" y="102" width="36" height="360" rx="14" fill="${boneMid}" opacity="0.5" />
          <!-- Cardiac silhouette -->
          <path d="M 272 252 C 334 252, 378 308, 376 382 C 334 402, 270 400, 256 376 C 248 330, 256 276, 272 252 Z" fill="${boneLight}" opacity="0.46" />
          <!-- Trachea -->
          <rect x="292" y="96" width="16" height="128" rx="6" fill="${darkAir}" opacity="0.7" />
          <!-- Hemidiaphragms -->
          <path d="M 118 432 Q 204 388 284 424" fill="none" stroke="${boneLight}" stroke-width="8" opacity="0.55" />
          <path d="M 316 436 Q 396 402 482 440" fill="none" stroke="${boneLight}" stroke-width="8" opacity="0.55" />
        </g>
      `;

    case 'brain':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Cranial vault -->
          <ellipse cx="300" cy="300" rx="186" ry="214" fill="${boneLight}" opacity="0.24" stroke="${boneLight}" stroke-width="10" />
          <ellipse cx="300" cy="300" rx="166" ry="194" fill="${darkAir}" />
          <!-- Cerebral hemispheres -->
          <path d="M 294 126 C 194 128, 148 214, 152 308 C 156 404, 212 474, 294 474 Z" fill="${tissue}" opacity="0.88" />
          <path d="M 306 126 C 406 128, 452 214, 448 308 C 444 404, 388 474, 306 474 Z" fill="${tissue}" opacity="0.88" />
          <!-- Cortical sulci folds -->
          ${[168, 214, 264, 318, 372, 418].map((y) => `
            <path d="M 164 ${y} Q 214 ${y - 14} 248 ${y + 8}" fill="none" stroke="${darkAir}" stroke-width="4" opacity="0.55" stroke-linecap="round" />
            <path d="M 436 ${y} Q 386 ${y - 14} 352 ${y + 8}" fill="none" stroke="${darkAir}" stroke-width="4" opacity="0.55" stroke-linecap="round" />
          `).join('')}
          <!-- Lateral ventricles (butterfly shape) -->
          <path d="M 296 238 C 266 218, 250 258, 268 302 C 254 342, 272 374, 296 346 Z" fill="${variant === 3 ? boneLight : darkAir}" opacity="0.82" />
          <path d="M 304 238 C 334 218, 350 258, 332 302 C 346 342, 328 374, 304 346 Z" fill="${variant === 3 ? boneLight : darkAir}" opacity="0.82" />
          <!-- Falx cerebri -->
          <line x1="300" y1="118" x2="300" y2="480" stroke="${boneMid}" stroke-width="2" opacity="0.5" />
        </g>
      `;

    case 'knee':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Soft tissue envelope -->
          <path d="M 176 74 C 154 220, 158 380, 184 526 L 424 526 C 446 380, 446 220, 418 74 Z" fill="${tissue}" opacity="0.32" />
          <!-- Distal femur -->
          <path d="M 232 76 L 356 76 C 366 168, 392 222, 384 268 C 374 294, 332 302, 296 296 C 256 300, 218 286, 216 254 C 216 210, 226 162, 232 76 Z" fill="${boneMid}" stroke="${boneLight}" stroke-width="4" opacity="0.72" />
          <!-- Patella (sagittal / anterior) -->
          ${variant === 0 || variant === 3 ? `<ellipse cx="188" cy="242" rx="28" ry="52" fill="${boneLight}" opacity="0.62" />` : ''}
          <!-- Meniscal wedges -->
          <polygon points="222,306 276,314 224,326" fill="${darkAir}" stroke="${boneMid}" stroke-width="1.5" />
          <polygon points="378,306 324,314 376,326" fill="${darkAir}" stroke="${boneMid}" stroke-width="1.5" />
          <!-- Cruciate ligament fibers -->
          <path d="M 284 274 L 322 332" stroke="${darkAir}" stroke-width="8" opacity="0.7" stroke-linecap="round" />
          <!-- Proximal tibia -->
          <path d="M 218 332 C 258 320, 342 320, 382 332 C 378 378, 358 430, 352 524 L 244 524 C 240 434, 224 380, 218 332 Z" fill="${boneMid}" stroke="${boneLight}" stroke-width="4" opacity="0.7" />
        </g>
      `;

    case 'shoulder':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Clavicle -->
          <path d="M 118 164 Q 252 132 372 178" fill="none" stroke="${boneLight}" stroke-width="18" opacity="0.64" stroke-linecap="round" />
          <!-- Acromion & scapula -->
          <path d="M 136 226 L 314 198 L 288 430 L 146 356 Z" fill="${boneMid}" opacity="0.4" stroke="${boneLight}" stroke-width="3" />
          <!-- Humeral head & shaft -->
          <circle cx="364" cy="272" r="56" fill="${boneLight}" opacity="0.62" />
          <path d="M 332 316 L 398 310 L 424 524 L 354 524 Z" fill="${boneMid}" stroke="${boneLight}" stroke-width="4" opacity="0.68" />
          <!-- Glenoid fossa -->
          <path d="M 304 236 Q 318 272 304 312" fill="none" stroke="${boneLight}" stroke-width="8" opacity="0.72" />
        </g>
      `;

    case 'abdomen':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Body cross-section -->
          <ellipse cx="300" cy="306" rx="224" ry="178" fill="${tissue}" opacity="0.46" stroke="${boneMid}" stroke-width="4" />
          <!-- Liver (patient right = viewer left) -->
          <path d="M 118 296 C 118 206, 198 162, 274 176 C 282 224, 248 278, 222 332 C 166 346, 124 332, 118 296 Z" fill="${boneMid}" opacity="0.68" />
          <!-- Spleen (viewer right) -->
          <path d="M 462 246 C 482 288, 464 342, 418 350 C 414 310, 428 266, 462 246 Z" fill="${boneMid}" opacity="0.62" />
          <!-- Kidneys -->
          <ellipse cx="222" cy="370" rx="34" ry="24" fill="${boneLight}" opacity="0.54" />
          <ellipse cx="378" cy="370" rx="34" ry="24" fill="${boneLight}" opacity="0.54" />
          <!-- Vertebral body & aorta -->
          <circle cx="300" cy="382" r="32" fill="${boneLight}" opacity="0.82" />
          <circle cx="312" cy="336" r="14" fill="${boneLight}" opacity="0.74" />
          <!-- Bowel loops (gas/fluid) -->
          <ellipse cx="332" cy="244" rx="46" ry="30" fill="${darkAir}" stroke="${boneMid}" stroke-width="2" />
          <ellipse cx="274" cy="276" rx="34" ry="22" fill="${darkAir}" stroke="${boneMid}" stroke-width="2" />
        </g>
      `;

    case 'lumbar':
      return variant >= 2
        ? `
          <g transform="translate(${shiftX}, 0)">
            <!-- Axial lumbar slice -->
            <ellipse cx="300" cy="300" rx="196" ry="176" fill="${tissue}" opacity="0.38" />
            <!-- Vertebral body / disc -->
            <ellipse cx="300" cy="248" rx="68" ry="52" fill="${boneMid}" stroke="${boneLight}" stroke-width="4" opacity="0.76" />
            <!-- Spinal canal (bright CSF on T2) -->
            <ellipse cx="300" cy="316" rx="28" ry="22" fill="${boneLight}" opacity="0.78" />
            <!-- Posterior elements / spinous process -->
            <path d="M 244 294 L 222 332 L 300 412 L 378 332 L 356 294" fill="none" stroke="${boneMid}" stroke-width="14" stroke-linejoin="round" opacity="0.65" />
            <!-- Paraspinal muscles -->
            <ellipse cx="212" cy="356" rx="46" ry="38" fill="${darkAir}" opacity="0.55" />
            <ellipse cx="388" cy="356" rx="46" ry="38" fill="${darkAir}" opacity="0.55" />
          </g>
        `
        : `
          <g transform="translate(${shiftX}, 0)">
            <!-- Sagittal lumbar spine -->
            ${[112, 186, 260, 334, 408].map((y, idx) => `
              <rect x="${222 + idx * 4}" y="${y}" width="84" height="54" rx="10" fill="${boneMid}" stroke="${boneLight}" stroke-width="3" opacity="0.76" />
              <rect x="${228 + idx * 4}" y="${y + 56}" width="74" height="14" rx="5" fill="${idx === 3 ? darkAir : boneLight}" opacity="0.6" />
            `).join('')}
            <!-- Thecal sac / CSF column -->
            <path d="M 326 98 C 332 220, 342 350, 356 496" fill="none" stroke="${variant === 0 ? boneLight : tissue}" stroke-width="26" opacity="0.64" stroke-linecap="round" />
            <!-- Cauda equina fibers -->
            <path d="M 326 106 C 332 220, 342 350, 354 486" fill="none" stroke="${darkAir}" stroke-width="4" opacity="0.6" />
          </g>
        `;

    case 'cervical':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Neck soft tissue contour -->
          <path d="M 206 80 C 194 240, 198 380, 178 520 L 420 520 C 402 380, 404 240, 412 80 Z" fill="${tissue}" opacity="0.34" />
          <!-- Tracheal airway -->
          <rect x="218" y="130" width="28" height="330" rx="12" fill="${darkAir}" opacity="0.82" />
          <!-- C2-C7 vertebral bodies -->
          ${[126, 182, 238, 294, 350, 406].map((y, idx) => `
            <rect x="${278 - idx * 3}" y="${y}" width="54" height="40" rx="6" fill="${boneLight}" opacity="0.78" />
            <polygon points="${348 - idx * 3},${y + 10} ${388 - idx * 3},${y + 22} ${348 - idx * 3},${y + 32}" fill="${boneMid}" opacity="0.7" />
          `).join('')}
        </g>
      `;

    case 'ankle':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Distal tibia & fibula -->
          <path d="M 244 74 L 336 74 L 348 338 L 236 338 Z" fill="${boneMid}" stroke="${boneLight}" stroke-width="4" opacity="0.72" />
          <path d="M 210 110 L 234 110 L 238 366 L 208 358 Z" fill="${boneLight}" opacity="0.66" />
          <!-- Talus & calcaneus -->
          <path d="M 244 352 C 276 340, 330 342, 352 358 L 348 416 L 246 416 Z" fill="${boneLight}" opacity="0.7" />
          <path d="M 224 426 L 386 426 L 398 498 L 216 498 Z" fill="${boneMid}" stroke="${boneLight}" stroke-width="3" opacity="0.62" />
        </g>
      `;

    case 'hip':
      return `
        <g transform="translate(${shiftX}, 0)">
          <!-- Pelvic ring & iliac wings -->
          <path d="M 112 136 C 148 112, 240 162, 266 254 L 222 332 C 154 324, 114 236, 112 136 Z" fill="${boneMid}" opacity="0.58" stroke="${boneLight}" stroke-width="3" />
          <path d="M 488 136 C 452 112, 360 162, 334 254 L 378 332 C 446 324, 486 236, 488 136 Z" fill="${boneMid}" opacity="0.58" stroke="${boneLight}" stroke-width="3" />
          <!-- Femoral heads & necks -->
          <circle cx="212" cy="292" r="42" fill="${boneLight}" opacity="0.72" />
          <circle cx="388" cy="292" r="42" fill="${boneLight}" opacity="0.72" />
          <path d="M 184 326 L 144 412 L 154 524 L 212 524 L 216 392 Z" fill="${boneMid}" opacity="0.68" />
          <path d="M 416 326 L 456 412 L 446 524 L 388 524 L 384 392 Z" fill="${boneMid}" opacity="0.68" />
          <!-- Sacrum -->
          <polygon points="264,174 336,174 316,282 284,282" fill="${boneLight}" opacity="0.52" />
        </g>
      `;
  }
}

function buildSvg(spec: ImageSpec): string {
  const highlight = spec.findingHighlight
    ? `<ellipse cx="${spec.findingHighlight.cx}" cy="${spec.findingHighlight.cy}" rx="${spec.findingHighlight.rx}" ry="${spec.findingHighlight.ry}" fill="url(#findingGlow)" opacity="0.72" />`
    : '';

  const rulerTicks = Array.from({ length: 11 }, (_, i) => {
    const y = 180 + i * 24;
    const len = i % 5 === 0 ? 12 : 6;
    return `<line x1="${582 - len}" y1="${y}" x2="582" y2="${y}" stroke="#6f7c91" stroke-width="1.2" opacity="0.55" />`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img" aria-label="${spec.modality} ${spec.seriesLabel}">
  <defs>
    <radialGradient id="vignette" cx="50%" cy="50%" r="62%">
      <stop offset="0%" stop-color="#1c212b" />
      <stop offset="72%" stop-color="#11151c" />
      <stop offset="100%" stop-color="#090c11" />
    </radialGradient>
    <radialGradient id="findingGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#e5ebf5" stop-opacity="0.72" />
      <stop offset="55%" stop-color="#b8c4d6" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#b8c4d6" stop-opacity="0" />
    </radialGradient>
    <filter id="filmGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch" result="noise" />
      <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise" />
      <feComponentTransfer in="grayNoise" result="softNoise">
        <feFuncA type="linear" slope="0.06" />
      </feComponentTransfer>
      <feBlend mode="screen" in="SourceGraphic" in2="softNoise" />
    </filter>
  </defs>

  <rect width="600" height="600" fill="url(#vignette)" />
  <g filter="url(#filmGrain)">
    ${renderAnatomy(spec.anatomy, spec.variant)}
    ${highlight}
  </g>

  <!-- Calibrated diagnostic orientation & scale overlay -->
  ${rulerTicks}
  <text x="18" y="30" fill="#9aa7ba" font-family="ui-monospace, SFMono-Regular, monospace" font-size="13" font-weight="600">${spec.modality}</text>
  <text x="582" y="30" text-anchor="end" fill="#7d8ba0" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11">${spec.sliceLabel}</text>

  <text x="20" y="306" fill="#cbd5e1" font-family="ui-monospace, SFMono-Regular, monospace" font-size="16" font-weight="600">${spec.orientationLeft}</text>
  <text x="580" y="306" text-anchor="end" fill="#cbd5e1" font-family="ui-monospace, SFMono-Regular, monospace" font-size="16" font-weight="600">${spec.orientationRight}</text>

  <text x="18" y="580" fill="#9aa7ba" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12">${spec.seriesLabel}</text>
  <text x="582" y="580" text-anchor="end" fill="#5e6b7e" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10">Synthetic mock study</text>
</svg>
`;
}

function main() {
  const outDir = path.resolve(process.cwd(), 'public', 'studies');
  fs.mkdirSync(outDir, { recursive: true });

  for (const spec of IMAGE_SPECS) {
    const filePath = path.join(outDir, spec.filename);
    fs.writeFileSync(filePath, buildSvg(spec), 'utf8');
  }

  console.log(`Generated ${IMAGE_SPECS.length} synthetic study images in ${outDir}`);
}

main();
