"""Opt-in Web Push. The scheduler never receives profiles or workout records."""
import base64
from collections import OrderedDict
from contextlib import closing
import hashlib
from http.client import HTTPSConnection
from http import HTTPStatus
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys
from threading import Lock, Thread
import time
from urllib.parse import urlsplit

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SITE = "https://openbeastmode.com"
ROOT = "/api/reminders/"
MAX_AGE = 15  # minutes
HOSTS = {
    "fcm.googleapis.com": ("/fcm/send/", "/wp/"),
    "updates.push.services.mozilla.com": ("/wpush/",),
    "web.push.apple.com": ("/",),
}


def compact(data):
    return json.dumps(data, separators=(",", ":")).encode()


def b64(raw):
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def endpoint_parts(endpoint):
    if not isinstance(endpoint, str) or not 36 <= len(endpoint) <= 3072:
        raise ValueError()
    if not re.fullmatch(r"https://[a-z0-9.-]+/[A-Za-z0-9._~%+=?&:/-]+", endpoint):
        raise ValueError()
    url = urlsplit(endpoint)
    host = url.netloc
    windows = re.fullmatch(r"[a-z0-9-]+\.notify\.windows\.com", host)
    paths = ("/w/",) if windows else HOSTS.get(host)
    if not paths or not url.path.startswith(paths) or ".." in url.path:
        raise ValueError()
    return host, url.path + ("?" + url.query if url.query else "")


def check_slots(slots, now):
    if not isinstance(slots, list) or not 1 <= len(slots) <= 16:
        raise ValueError()
    if not all(type(x) is int and now - 1 <= x <= now + 29 * 1440 for x in slots):
        raise ValueError()
    if any(b-a < 18 * 60 for a, b in zip(slots, slots[1:])):
        raise ValueError()
    return slots


class Reminders:
    def __init__(self, filename, secret):
        self.filename = filename
        if len(secret) != 64:
            raise ValueError("Invalid scheduler credentials")
        self.cipher = AESGCM(secret[:32])
        self.signer = ec.derive_private_key(int.from_bytes(secret[32:], "big"), ec.SECP256R1())
        self.public = b64(self.signer.public_key().public_bytes(
            serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
        self.limits = OrderedDict()
        self.test_times = OrderedDict()
        self.lock = Lock()
        with closing(self.db()) as db:
            db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS jobs(
                    key BLOB PRIMARY KEY, due INTEGER NOT NULL, payload BLOB NOT NULL
                );
                CREATE INDEX IF NOT EXISTS next_job ON jobs(due);
            """)

    def db(self):
        return sqlite3.connect(self.filename, timeout=5, isolation_level=None)

    def seal(self, key, endpoint, slots):
        nonce = secrets.token_bytes(12)
        return nonce + self.cipher.encrypt(nonce, compact([endpoint, slots]), key)

    def change(self, action, body, now):
        endpoint = body.get("endpoint")
        endpoint_parts(endpoint)
        key = hashlib.sha256(endpoint.encode()).digest()
        with closing(self.db()) as db:
            if action == "stop":
                db.execute("DELETE FROM jobs WHERE key=?", (key,))
            else:
                slots = check_slots(body.get("slots"), now)
                blob = self.seal(key, endpoint, slots)
                db.execute("INSERT OR REPLACE INTO jobs VALUES(?,?,?)", (key, slots[0], blob))
        return {"ok": True}

    def test_push(self, body):
        """Send a single short-lived alert without modifying the workout queue."""
        endpoint = body.get("endpoint")
        endpoint_parts(endpoint)
        key = hashlib.sha256(endpoint.encode()).digest()
        with closing(self.db()) as db:
            if not db.execute("SELECT 1 FROM jobs WHERE key=?", (key,)).fetchone():
                return 410, {}
        with self.lock:
            now = time.monotonic()
            if now - self.test_times.get(key, -60) < 60:
                return 429, {}
            self.test_times[key] = now
            self.test_times.move_to_end(key)
            while len(self.test_times) > 4096:
                self.test_times.popitem(last=False)
        status = self.send(endpoint, test=True)
        if 200 <= status < 300:
            return 202, {"ok": True}
        return (410 if status in (404, 410) else 503), {}

    def request(self, env):
        path = env.get("PATH_INFO")
        if path == ROOT+"key" and env.get("REQUEST_METHOD") == "GET":
            return 200, {"publicKey": self.public}
        if path not in (ROOT+"save", ROOT+"stop", ROOT+"test"):
            return 404, {}
        if (env.get("REQUEST_METHOD") != "POST" or env.get("HTTP_ORIGIN") != SITE or
                env.get("HTTP_X_OBM") != "1" or env.get("HTTP_SEC_FETCH_SITE", "same-origin") != "same-origin"
                or env.get("CONTENT_TYPE", "").split(";")[0] != "application/json"):
            return 403, {}
        size = int(env.get("CONTENT_LENGTH") or 0)
        if not 0 < size <= 4096:
            return 413, {}
        minute = int(time.time() // 60)
        ip = env.get("HTTP_X_REAL_IP", env.get("REMOTE_ADDR", ""))
        with self.lock:
            key = (ip, minute)
            self.limits[key] = self.limits.get(key, 0) + 1
            if self.limits[key] > 30:
                return 429, {}
            while len(self.limits) > 4096:
                self.limits.popitem(last=False)
        body = json.loads(env["wsgi.input"].read(size))
        if not isinstance(body, dict):
            return 400, {}
        if path == ROOT+"test":
            return self.test_push(body)
        return 200, self.change(path.split("/")[-1], body, minute)

    def __call__(self, env, start):
        try:
            status, data = self.request(env)
        except (ValueError, TypeError, RecursionError, OverflowError):
            status, data = 400, {}
        except Exception:
            status, data = 503, {}
        start(f"{status} {HTTPStatus(status).phrase}", [
            ("Content-Type", "application/json"), ("Cache-Control", "no-store"),
            ("X-Content-Type-Options", "nosniff")])
        return [compact(data)]

    def authorization(self, host):
        # RFC 8292. The push service gets an empty wake-up, never workout text.
        claims = {"aud": "https://"+host, "exp": int(time.time()) + 3600, "sub": SITE+"/"}
        unsigned = b64(compact({"typ": "JWT", "alg": "ES256"}))+"."+b64(compact(claims))
        sig = self.signer.sign(unsigned.encode(), ec.ECDSA(hashes.SHA256()))
        r, s = decode_dss_signature(sig)
        token = unsigned+"."+b64(r.to_bytes(32, "big")+s.to_bytes(32, "big"))
        return f"vapid t={token}, k={self.public}"

    def send(self, endpoint, *, test=False):
        # TLS, fixed provider hosts, no redirects or proxy inheritance.
        host, path = endpoint_parts(endpoint)
        with closing(HTTPSConnection(host, timeout=6)) as conn:
            conn.request("POST", path, b"", {"Authorization": self.authorization(host),
                         "TTL": "60" if test else "900", "Urgency": "high" if test else "normal",
                         "Topic": "obm-test" if test else "obm-workout"})
            return conn.getresponse().status

    def deliver(self, minute):
        with closing(self.db()) as db:
            job = db.execute("SELECT key, payload FROM jobs WHERE due<=? ORDER BY due LIMIT 1",
                             (minute,)).fetchone()
            if not job:
                return False
            key, blob = job
            raw = self.cipher.decrypt(blob[:12], blob[12:], key)
            endpoint, slots = json.loads(raw)
            due = slots.pop(0)
            retry = False
            if minute - due < MAX_AGE:
                try:
                    status = self.send(endpoint)
                except OSError:
                    status = 503
                if status in (404, 410):
                    slots = []
                elif status >= 500 or status == 429:
                    slots.insert(0, due)
                    retry = True
                if status >= 300:
                    print("Reminder provider status", status, file=sys.stderr)
            # Do not resurrect a cancelled or rescheduled subscription.
            if slots:
                db.execute("UPDATE jobs SET due=?,payload=? WHERE key=? AND payload=?",
                           (minute + 3 if retry else slots[0], self.seal(key, endpoint, slots), key, blob))
            else:
                db.execute("DELETE FROM jobs WHERE key=? AND payload=?", (key, blob))
            return True

    def worker(self):
        while True:
            try:
                if self.deliver(int(time.time() // 60)):
                    continue
            except Exception as error:
                print("Scheduler error", type(error).__name__, file=sys.stderr)
            time.sleep(10)


if __name__ == "__main__":
    sys.path.insert(0, "/srv/obm-members/vendor")
    from waitress import serve
    secret = (Path(os.environ["CREDENTIALS_DIRECTORY"]) / "push.key").read_bytes()
    app = Reminders(Path(os.environ["STATE_DIRECTORY"]) / "schedule.db", secret)
    Thread(target=app.worker, daemon=True).start()
    serve(app, host="127.0.0.1", port=9190, threads=3, connection_limit=32,
          max_request_body_size=4097, channel_timeout=20, expose_tracebacks=False)
