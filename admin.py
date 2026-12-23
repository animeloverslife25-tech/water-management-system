"""Local GreenCity administrator and short-lived browser sessions."""
import hashlib
import hmac
import json
import secrets
import time
from collections import deque

from greencity import write_file

USERNAME = "admin"
SESSION_SECONDS = 8 * 3600


def derive(password, salt):
    return hashlib.scrypt(password.encode("utf-8"), salt=bytes.fromhex(salt),
                          n=2**15, r=8, p=3, maxmem=64 * 1024 * 1024).hex()


def set_password(path, password, *, initial=False):
    if not isinstance(password, str) or not 12 <= len(password) <= 256 or not password.strip():
        raise ValueError("Use a password with 12 to 256 characters.")
    salt = secrets.token_hex(16)
    record = json.dumps({"salt": salt, "hash": derive(password, salt)})
    if initial:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("x", encoding="utf-8") as file:
            file.write(record)
    else:
        write_file(path, record)


class Admin:
    """Caller holds the server lock during session and password operations."""
    def __init__(self, path):
        self.path = path
        self.sessions = {}
        self.failures = deque()
        if not path.is_file():
            raise RuntimeError("Set the administrator password before starting GreenCity.")

    def verify(self, username, password):
        now = time.monotonic()
        while self.failures and self.failures[0] <= now - 60:
            self.failures.popleft()
        if len(self.failures) >= 5:
            raise ValueError("Too many attempts. Wait a minute before trying again.")
        entry = json.loads(self.path.read_text(encoding="utf-8"))
        if (isinstance(password, str) and len(password) <= 256
                and hmac.compare_digest(derive(password, entry["salt"]), entry["hash"])
                and username == USERNAME):
            self.failures.clear()
            return True
        self.failures.append(now)
        return False

    def signed_in(self, token):
        return self.sessions.get(token, 0) > time.monotonic()

    def start(self):
        self.sessions = {k: v for k, v in self.sessions.items() if self.signed_in(k)}
        token = secrets.token_urlsafe(32)
        self.sessions[token] = time.monotonic() + SESSION_SECONDS
        return token

    def change(self, current, new):
        if not self.verify(USERNAME, current):
            raise ValueError("The current password is incorrect.")
        if new == current:
            raise ValueError("Choose a different password.")
        set_password(self.path, new)
        self.sessions.clear()
