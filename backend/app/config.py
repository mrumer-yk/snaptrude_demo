from pathlib import Path
import os


ROOT_DIR = Path(__file__).resolve().parents[2]


def load_dotenv(path: Path) -> None:
  if not path.exists():
    return

  for raw_line in path.read_text(encoding="utf-8").splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
      continue

    key, value = line.split("=", 1)
    key = key.strip()
    value = value.strip().strip('"').strip("'")
    os.environ.setdefault(key, value)


load_dotenv(ROOT_DIR / ".env")

DATABASE_PATH = Path(os.getenv("SQLITE_PATH", ROOT_DIR / "prisma" / "dev.db"))
AUTH_SECRET = os.getenv("AUTH_SECRET", "replace-with-a-long-random-secret")
SESSION_COOKIE = "snaptrude_copilot_session"
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
