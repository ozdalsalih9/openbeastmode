"""Bounded local Qwen check-ins for pressing movements."""
import json
import threading
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen

EXERCISES = {
    "wall": ("Wall push-up", "move your feet a little farther from the wall", "stand closer to the wall"),
    "incline": ("Incline push-up", "use a slightly lower stable support", "raise your hands on a secure surface"),
    "push": ("Floor push-up", "add a short pause near the floor", "elevate your hands on a fixed support"),
    "pause": ("Paused push-up", "lengthen the pause slightly", "switch to a regular push-up"),
    "slow": ("Tempo push-up", "add a pause at the bottom", "shorten the lowering phase"),
    "offset": ("Assisted archer push-up", "shift slightly more weight toward the working hand", "reduce the side shift or return to standard push-ups"),
    "bench": ("Dumbbell bench press", "use the smallest available weight increase", "use lighter dumbbells"),
    "chest": ("Machine chest press", "use the smallest available weight increase", "lower the machine load"),
    "floor": ("Dumbbell floor press", "use the smallest available weight increase", "use lighter dumbbells"),
}
GOALS = {"muscle": "muscle growth", "strength": "strength", "endurance": "muscular endurance"}
FEEDBACK = {"easy": "too easy, many reps left", "steady": "on target", "hard": "missed target"}
# The model ranks technique and logging cues. The prescribed workload stays deterministic.
CUES = {
    "tempo": "Lower smoothly and keep the same range on every rep. Log the last rep you could control.",
    "strength": "Take the full rest interval. Compare the first clean set with your previous session at the same difficulty.",
    "endurance": "Keep a repeatable rhythm. Track whether the last set stays close to your first in clean reps.",
    "muscle": "Record clean reps on every set. Look for progress at the same resistance before changing difficulty.",
    "form": "End the set as soon as your range shortens. Keep shoulders stable and avoid forcing a painful position.",
    "balance": "Match the two sides. Start with the less confident side and let its clean reps set the limit.",
    "position": "Keep your trunk braced and hips in line with your shoulders. Record the hand position so you can repeat it.",
    "weights": "Keep your wrists above your elbows and lower both sides evenly. Log the load and reps together.",
}

cache = {}
recent = deque()
lock = threading.Lock()
inference = threading.BoundedSemaphore(1)


def coach(goal, exercise, effort):
    name, harder, easier = EXERCISES[exercise]
    cues = ["tempo", goal, "form"]
    cues.append("weights" if exercise in {"bench", "chest", "floor"} else "position")
    if exercise == "offset":
        cues.append("balance")
    options = "\n".join(f"{key}: {CUES[key]}" for key in cues)
    prompt = (
        f"Coach an adult training for {GOALS[goal]}. Their {name} was {FEEDBACK[effort]}. "
        f"Pick the single most useful coaching cue for this feedback and exercise.\n{options}"
    )
    payload = {"model": "qwen3.5:4b", "prompt": prompt, "think": False, "stream": False,
               "format": {"type": "string", "enum": cues},
               "options": {"temperature": 0, "num_ctx": 2048, "num_predict": 16, "num_thread": 3}}
    request = Request("http://127.0.0.1:11434/api/generate", json.dumps(payload).encode(),
                      {"Content-Type": "application/json"})
    with urlopen(request, timeout=65) as response:
        choice = json.loads(json.load(response)["response"])
    if choice not in cues:
        raise ValueError("Invalid selection")
    action = {
        "easy": f"Add a clean rep within the range. If you reached the top on every set twice, {harder} and start at the lower end.",
        "steady": "Repeat this difficulty next session. Add a rep within the range only if you still have two clean reps left.",
        "hard": f"Next session, {easier}. Start at the lower end with two or three good reps left.",
    }[effort]
    return {"tip": f"{name} · {action} {CUES[choice]}"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, data=None):
        body = json.dumps(data or {}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/coach" or self.headers.get("Origin") != "https://openbeastmode.com":
            return self.reply(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if self.headers.get_content_type() != "application/json" or not 0 < size <= 256:
                return self.reply(400)
            user = json.loads(self.rfile.read(size))
            if not isinstance(user, dict) or set(user) != {"goal", "exercise", "effort"}:
                return self.reply(400)
            key = user["goal"], user["exercise"], user["effort"]
            if key[0] not in GOALS or key[1] not in EXERCISES or key[2] not in FEEDBACK:
                return self.reply(400)
        except (ValueError, TypeError):
            return self.reply(400)

        now = time.monotonic()
        client = self.headers.get("X-Real-IP")
        with lock:
            while recent and recent[0][0] < now - 60:
                recent.popleft()
            if len(recent) >= 300 or sum(ip == client for _, ip in recent) >= 12:
                return self.reply(429)
            recent.append((now, client))
            previous = cache.get(key)
        if previous:
            return self.reply(200, previous)
        if not inference.acquire(blocking=False):
            return self.reply(503)
        try:
            data = coach(*key)
            with lock:
                cache[key] = data
        except (ValueError, KeyError, TypeError, OSError):
            return self.reply(503)
        finally:
            inference.release()
        self.reply(200, data)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 9187), Handler).serve_forever()

