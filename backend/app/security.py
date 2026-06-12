import hashlib
import hmac
from http.cookies import SimpleCookie

from .config import AUTH_SECRET, SESSION_COOKIE


def verify_password(password: str, stored_hash: str) -> bool:
  try:
    scheme, iterations_text, salt, original_hash = stored_hash.split("$")
    if scheme != "pbkdf2":
      return False
    iterations = int(iterations_text)
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations, 32)
    original = bytes.fromhex(original_hash)
    return hmac.compare_digest(candidate, original)
  except Exception:
    return False


def hash_password(password: str, salt: str = "snaptrude-demo-salt") -> str:
  iterations = 120000
  digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations, 32).hex()
  return f"pbkdf2${iterations}${salt}${digest}"


def create_session_token(firm_id: str) -> str:
  signature = hmac.new(AUTH_SECRET.encode(), firm_id.encode(), hashlib.sha256).hexdigest()
  return f"{firm_id}.{signature}"


def verify_session_token(token: str | None) -> str | None:
  if not token or "." not in token:
    return None
  firm_id, signature = token.rsplit(".", 1)
  expected = hmac.new(AUTH_SECRET.encode(), firm_id.encode(), hashlib.sha256).hexdigest()
  if hmac.compare_digest(signature, expected):
    return firm_id
  return None


def extract_cookie(header: str | None) -> str | None:
  if not header:
    return None
  cookie = SimpleCookie()
  cookie.load(header)
  morsel = cookie.get(SESSION_COOKIE)
  return morsel.value if morsel else None

