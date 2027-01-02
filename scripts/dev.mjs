import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function resolvePythonBin() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(rootDir, '.venv', 'Scripts', 'python.exe'),
          path.join(rootDir, 'backend', '.venv', 'Scripts', 'python.exe'),
          'python',
        ]
      : [
          path.join(rootDir, '.venv', 'bin', 'python'),
          path.join(rootDir, 'backend', '.venv', 'bin', 'python'),
          'python3',
          'python',
        ];

  for (const candidate of candidates) {
    if (!path.isAbsolute(candidate) || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

const pythonBin = resolvePythonBin();
const mainPy = path.join(rootDir, 'main.py');

const proc = spawn(pythonBin, [mainPy, ...process.argv.slice(2)], {
  cwd: rootDir,
  env: process.env,
  stdio: 'inherit',
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (!proc.killed && proc.exitCode === null) {
      proc.kill(sig);
    }
  });
}

proc.on('error', (err) => {
  console.error(`[dev] Gagal menjalankan Python (${pythonBin}): ${err.message}`);
  process.exit(1);
});

proc.on('exit', (code) => {
  process.exit(code ?? 0);
});
