"""Launcher tunggal LokaKasir: siapkan .venv, dependensi, database MySQL, lalu jalankan backend & frontend."""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import threading
import time
import venv

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
VENV_DIR = ROOT_DIR / ".venv"
REQ_FILE = BACKEND_DIR / "requirements.txt"
REQ_MARKER = VENV_DIR / ".lokakasir_req_hash"
ENV_FILE = BACKEND_DIR / ".env"
ENV_EXAMPLE_FILE = BACKEND_DIR / ".env.example"
NODE_MODULES_DIR = ROOT_DIR / "node_modules"
PKG_MARKER = NODE_MODULES_DIR / ".lokakasir_pkg_hash"
VITE_BIN = NODE_MODULES_DIR / "vite" / "bin" / "vite.js"

REQUIRED_BACKEND_MODULES = (
    "fastapi",
    "uvicorn",
    "pymysql",
    "dotenv",
    "multipart",
    "pydantic",
)


def _file_sha256(*paths: Path) -> str:
    digest = hashlib.sha256()
    for path in paths:
        if path.is_file():
            digest.update(path.name.encode("utf-8"))
            digest.update(path.read_bytes())
    return digest.hexdigest()


def _get_venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def _is_in_root_venv() -> bool:
    return Path(sys.prefix).resolve() == VENV_DIR.resolve()


def _ensure_root_venv_and_reexec() -> Path:
    """Memastikan root .venv tersedia dan menjalankan skrip ini di dalam .venv tersebut."""
    venv_python = _get_venv_python()
    if not venv_python.is_file():
        print("[setup] Membuat virtual environment Python di .venv ...")
        venv.create(VENV_DIR, with_pip=True)

    if not _is_in_root_venv():
        try:
            proc = subprocess.run([str(venv_python), str(Path(__file__).resolve()), *sys.argv[1:]])
            sys.exit(proc.returncode)
        except KeyboardInterrupt:
            sys.exit(0)

    return venv_python


def _backend_modules_present() -> bool:
    return all(importlib.util.find_spec(mod) is not None for mod in REQUIRED_BACKEND_MODULES)


def _ensure_backend_requirements(python_bin: Path) -> None:
    """Menginstall dependensi Python dari backend/requirements.txt bila belum lengkap atau berubah."""
    if not REQ_FILE.is_file():
        return
    expected_hash = _file_sha256(REQ_FILE)
    current_hash = REQ_MARKER.read_text(encoding="utf-8").strip() if REQ_MARKER.is_file() else ""

    if current_hash == expected_hash and _backend_modules_present():
        return

    print("[setup] Memeriksa dan menginstall dependensi backend (backend/requirements.txt)...")
    subprocess.run(
        [str(python_bin), "-m", "pip", "install", "-r", str(REQ_FILE)],
        cwd=ROOT_DIR,
        check=True,
    )
    REQ_MARKER.write_text(expected_hash, encoding="utf-8")


def _ensure_backend_env() -> None:
    if not ENV_FILE.is_file() and ENV_EXAMPLE_FILE.is_file():
        shutil.copyfile(ENV_EXAMPLE_FILE, ENV_FILE)
        print("[setup] backend/.env dibuat otomatis dari backend/.env.example")


def _resolve_command(name: str) -> str:
    candidates = [f"{name}.cmd", name] if os.name == "nt" else [name]
    for candidate in candidates:
        found = shutil.which(candidate)
        if found:
            return found
    raise RuntimeError(
        f"Perintah '{name}' tidak ditemukan. Pastikan Node.js (v20+) sudah terpasang di sistem."
    )


def _ensure_frontend_dependencies() -> str:
    """Menginstall node_modules otomatis bila belum ada atau package.json berubah."""
    node_bin = _resolve_command("node")
    npm_bin = _resolve_command("npm")

    expected_hash = _file_sha256(ROOT_DIR / "package.json", ROOT_DIR / "package-lock.json")
    current_hash = PKG_MARKER.read_text(encoding="utf-8").strip() if PKG_MARKER.is_file() else ""

    if not VITE_BIN.is_file() or current_hash != expected_hash:
        print("[setup] Menginstall dependensi frontend (npm install)...")
        subprocess.run([npm_bin, "install"], cwd=ROOT_DIR, check=True)
        NODE_MODULES_DIR.mkdir(parents=True, exist_ok=True)
        PKG_MARKER.write_text(expected_hash, encoding="utf-8")

    return node_bin


def _ensure_database_ready() -> None:
    """Menginisialisasi database MySQL & data seed otomatis jika MySQL sudah berjalan."""
    backend_str = str(BACKEND_DIR)
    if backend_str not in sys.path:
        sys.path.insert(0, backend_str)

    from db_init import ensure_database_initialized  # noqa: PLC0415

    ok, err = ensure_database_initialized()
    if ok:
        print("[database] Database MySQL (lokakasir_db) siap.")
    else:
        print(f"[database] Peringatan: MySQL belum terjangkau ({err}).")
        print("[database] Pastikan klik 'Start' pada MySQL di XAMPP Control Panel.")


def _stream_output(pipe, label: str) -> None:
    if pipe is None:
        return
    try:
        for line in iter(pipe.readline, ""):
            if line:
                sys.stdout.write(f"[{label}] {line}")
                sys.stdout.flush()
    finally:
        pipe.close()


def _terminate_process(proc: subprocess.Popen[str]) -> None:
    if proc.poll() is not None:
        return
    try:
        proc.terminate()
        proc.wait(timeout=2)
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            proc.kill()
    except OSError:
        pass


def _run_servers(python_bin: Path, node_bin: str, backend_port: int, frontend_port: int) -> int:
    print(
        f"Menyalakan LokaKasir (Backend FastAPI :{backend_port} + Frontend Vite :{frontend_port})..."
    )
    print(f"Buka di browser: http://localhost:{frontend_port}")
    print("Tekan Ctrl + C untuk menghentikan backend dan frontend.\n")

    backend_proc = subprocess.Popen(
        [
            str(python_bin),
            "-m",
            "uvicorn",
            "main:app",
            "--reload",
            "--port",
            str(backend_port),
        ],
        cwd=BACKEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )

    frontend_proc = subprocess.Popen(
        [node_bin, str(VITE_BIN), f"--port={frontend_port}", "--host=0.0.0.0"],
        cwd=ROOT_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )

    for proc, label in ((backend_proc, "backend"), (frontend_proc, "frontend")):
        threading.Thread(
            target=_stream_output,
            args=(proc.stdout, label),
            daemon=True,
        ).start()

    stop_requested = False

    def _handle_signal(_signum, _frame):
        nonlocal stop_requested
        stop_requested = True

    signal.signal(signal.SIGINT, _handle_signal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_signal)

    exit_code = 0
    try:
        while not stop_requested:
            backend_rc = backend_proc.poll()
            frontend_rc = frontend_proc.poll()
            if backend_rc is not None:
                print(f"[backend] Berhenti (exit code {backend_rc}). Menghentikan frontend...")
                exit_code = backend_rc
                break
            if frontend_rc is not None:
                print(f"[frontend] Berhenti (exit code {frontend_rc}). Menghentikan backend...")
                exit_code = frontend_rc
                break
            time.sleep(0.25)
    except KeyboardInterrupt:
        pass
    finally:
        _terminate_process(frontend_proc)
        _terminate_process(backend_proc)

    return exit_code


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Launcher otomatis LokaKasir (.venv, dependensi, database MySQL, backend, & frontend)."
    )
    parser.add_argument(
        "--setup-only",
        action="store_true",
        help="Hanya menyiapkan .venv, dependensi, .env, dan inisialisasi database tanpa menyalakan server.",
    )
    parser.add_argument("--backend-port", type=int, default=8000)
    parser.add_argument("--frontend-port", type=int, default=3000)
    args = parser.parse_args()

    python_bin = _ensure_root_venv_and_reexec()
    _ensure_backend_requirements(python_bin)
    _ensure_backend_env()
    node_bin = _ensure_frontend_dependencies()
    _ensure_database_ready()

    if args.setup_only:
        print("[setup] Persiapan lingkungan LokaKasir selesai.")
        return 0

    return _run_servers(
        python_bin=python_bin,
        node_bin=node_bin,
        backend_port=args.backend_port,
        frontend_port=args.frontend_port,
    )


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"[error] {exc}", file=sys.stderr)
        sys.exit(1)
