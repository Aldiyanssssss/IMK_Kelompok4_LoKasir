import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');

function resolvePythonBin() {
  const candidates = process.platform === 'win32'
    ? [
        path.join(backendDir, '.venv', 'Scripts', 'python.exe'),
        'python',
      ]
    : [
        path.join(backendDir, '.venv', 'bin', 'python'),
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

function prefixStream(stream, label, writer) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      writer.write(`[${label}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      writer.write(`[${label}] ${buffer}\n`);
      buffer = '';
    }
  });
}

const backendEnv = path.join(backendDir, '.env');
const backendEnvExample = path.join(backendDir, '.env.example');
if (!fs.existsSync(backendEnv) && fs.existsSync(backendEnvExample)) {
  fs.copyFileSync(backendEnvExample, backendEnv);
  console.log('[setup] backend/.env dibuat otomatis dari backend/.env.example');
}

const pythonBin = resolvePythonBin();
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

console.log('Menyalakan LokaKasir (Backend FastAPI :8000 + Frontend Vite :3000)...');

const backendProc = spawn(
  pythonBin,
  ['-m', 'uvicorn', 'main:app', '--reload', '--port', '8000'],
  {
    cwd: backendDir,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  }
);

const frontendProc = spawn(
  process.execPath,
  [viteBin, '--port=3000', '--host=0.0.0.0'],
  {
    cwd: rootDir,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  }
);

prefixStream(backendProc.stdout, 'backend', process.stdout);
prefixStream(backendProc.stderr, 'backend', process.stderr);
prefixStream(frontendProc.stdout, 'frontend', process.stdout);
prefixStream(frontendProc.stderr, 'frontend', process.stderr);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const proc of [frontendProc, backendProc]) {
    if (!proc.killed && proc.exitCode === null) {
      proc.kill('SIGTERM');
    }
  }

  setTimeout(() => {
    for (const proc of [frontendProc, backendProc]) {
      if (!proc.killed && proc.exitCode === null) {
        proc.kill('SIGKILL');
      }
    }
    process.exit(exitCode);
  }, 800).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

backendProc.on('error', (err) => {
  console.error(`[backend] Gagal menjalankan uvicorn (${pythonBin}): ${err.message}`);
  shutdown(1);
});

frontendProc.on('error', (err) => {
  console.error(`[frontend] Gagal menjalankan Vite: ${err.message}`);
  shutdown(1);
});

backendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[backend] Berhenti (exit code ${code ?? 0}). Menghentikan frontend...`);
    shutdown(code ?? 1);
  }
});

frontendProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[frontend] Berhenti (exit code ${code ?? 0}). Menghentikan backend...`);
    shutdown(code ?? 1);
  }
});
