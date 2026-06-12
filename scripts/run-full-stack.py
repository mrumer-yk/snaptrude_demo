import os
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def command(name: str) -> str:
  result = shutil.which(name)
  if result:
    return result
  raise RuntimeError(f"Could not find {name} on PATH.")


def main():
  env = os.environ.copy()
  env.setdefault("PYTHON_BACKEND_URL", "http://127.0.0.1:8000")

  backend = subprocess.Popen(
    [
      sys.executable,
      "-m",
      "uvicorn",
      "backend.app.main:app",
      "--host",
      "127.0.0.1",
      "--port",
      "8000",
      "--reload",
    ],
    cwd=ROOT,
    env=env,
  )
  frontend = subprocess.Popen(
    [command("node"), "node_modules/next/dist/bin/next", "dev", "-p", "3000"],
    cwd=ROOT,
    env=env,
  )

  print("Python backend: http://127.0.0.1:8000")
  print("Next frontend:  http://localhost:3000")
  print("Demo login:     pilot@snaptrude.test / demo123")

  processes = [backend, frontend]

  def stop_processes(*_args):
    for process in processes:
      if process.poll() is None:
        process.terminate()

  signal.signal(signal.SIGINT, stop_processes)
  signal.signal(signal.SIGTERM, stop_processes)

  try:
    while all(process.poll() is None for process in processes):
      time.sleep(0.5)
  finally:
    stop_processes()
    for process in processes:
      try:
        process.wait(timeout=5)
      except subprocess.TimeoutExpired:
        process.kill()


if __name__ == "__main__":
  main()
