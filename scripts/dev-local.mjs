import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const envExamplePath = path.join(rootDir, '.env.example');
const envLocalPath = path.join(rootDir, '.env.local');
const isWindows = process.platform === 'win32';

function runStep(command, args, label) {
  console.log(`\n[dev:local] ${label}...`);
  const result = spawnSync(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWindows,
  });

  if (result.error) {
    console.error(`[dev:local] Failed to start "${command}": ${result.error.message}`);
    process.exit(1);
  }
  if (typeof result.status === 'number' && result.status !== 0) {
    console.error(`[dev:local] Step failed with exit code ${result.status}.`);
    process.exit(result.status);
  }
}

if (!existsSync(envLocalPath)) {
  if (!existsSync(envExamplePath)) {
    console.error('[dev:local] Missing .env.example in repository root.');
    process.exit(1);
  }
  copyFileSync(envExamplePath, envLocalPath);
  console.log('[dev:local] Created .env.local from .env.example');
} else {
  console.log('[dev:local] Using existing .env.local');
}

runStep(
  'docker',
  ['compose', 'up', '-d', '--wait'],
  'Starting local PostgreSQL 16 via Docker Compose',
);

runStep(
  'pnpm',
  ['db:setup'],
  'Pushing Drizzle schema and seeding 10 synthetic studies',
);

console.log('\n[dev:local] Starting Next.js dev server on http://localhost:3000...\n');
const devServer = spawn('pnpm', ['dev'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: isWindows,
});

function forwardSignal(signal) {
  if (!devServer.killed) {
    devServer.kill(signal);
  }
}

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

devServer.on('exit', (code) => {
  process.exit(code ?? 0);
});
