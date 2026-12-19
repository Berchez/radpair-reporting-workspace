import { config as loadEnv } from 'dotenv';
import { closeDb } from '@/db';
import { SEED_STUDIES, seedDatabase } from '@/db/seed';

loadEnv({ path: '.env.local' });
loadEnv();

const resetReports = process.argv.includes('--reset');

seedDatabase(undefined, { resetReports })
  .then(() => {
    console.log(
      resetReports
        ? `Reset and seeded ${SEED_STUDIES.length} synthetic radiology studies.`
        : `Seeded ${SEED_STUDIES.length} synthetic radiology studies.`,
    );
  })
  .catch((err) => {
    console.error('Database seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
