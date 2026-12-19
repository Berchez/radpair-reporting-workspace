import { config as loadEnv } from 'dotenv';
import { closeDb } from '@/db';
import { SEED_STUDIES, seedDatabase } from '@/db/seed';

loadEnv({ path: '.env.local' });
loadEnv();

seedDatabase()
  .then(() => {
    console.log(`Seeded ${SEED_STUDIES.length} synthetic radiology studies.`);
  })
  .catch((err) => {
    console.error('Database seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
