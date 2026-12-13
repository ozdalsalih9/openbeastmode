"""Local Qwen session reviews, legacy pressing check-ins and aggregate visitor counts."""
import json
import os
import sqlite3
from contextlib import closing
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
    choice = select_cue(prompt, cues)
    action = {
        "easy": f"Add a clean rep within the range. If you reached the top on every set twice, {harder} and start at the lower end.",
        "steady": "Repeat this difficulty next session. Add a rep within the range only if you still have two clean reps left.",
        "hard": f"Next session, {easier}. Start at the lower end with two or three good reps left.",
    }[effort]
    return {"tip": f"{name} · {action} {CUES[choice]}"}


def select_cue(prompt, cues):
    payload = {"model": "qwen3.5:4b", "prompt": prompt, "think": False, "stream": False,
               "format": {"type": "string", "enum": cues},
               "options": {"temperature": 0, "num_ctx": 2048, "num_predict": 16, "num_thread": 3}}
    request = Request("http://127.0.0.1:11434/api/generate", json.dumps(payload).encode(),
                      {"Content-Type": "application/json"})
    with urlopen(request, timeout=65) as response:
        choice = json.loads(json.load(response)["response"])
    if choice not in cues:
        raise ValueError("Invalid selection")
    return choice


ACTIONS = {
    "recover": "Remove one set from each movement with multiple sets to reduce fatigue.",
    "rest": "Extend recovery between sets by 30 seconds to improve rep quality.",
    "short": "Trim one set from the last two movements to fit the available time.",
    "pace": "Add a one-second pause at a comfortable position on the first movement. Keep reps in range.",
    "consolidate": "Repeat the session at the same difficulty. Match the last controlled set before progressing.",
    "progress": "Try one extra clean rep on the first movement within the range, keeping 2–3 good reps in reserve.",
}
CATEGORIES = {
    "goal": GOALS, "effort": FEEDBACK, "focus": ("balanced", "glutes", "core", "upper"),
    "level": ("New", "Returning", "Regular", "Advanced"),
    "equipment": ("Gym", "Dumbbells", "Bodyweight"),
    "performance": ("unknown", "below", "met"),
    "recovery": ("fresh", "normal", "tired"),
    "first": ("push", "pull", "legs", "hips", "core", "accessory"),
    "minutes": (30, 45, 60), "week": (1, 2, 3, 4),
}


def review_key(user):
    if set(user) != set(CATEGORIES) | {"sets", "tail", "timed"}:
        raise ValueError()
    for field, choices in CATEGORIES.items():
        if isinstance(user[field], bool) or user[field] not in choices:
            raise ValueError()
    sets = user["sets"]
    if type(sets) is not int or not 1 <= sets <= 28 or any(type(user[k]) is not bool for k in ("tail", "timed")):
        raise ValueError()
    return tuple(sorted(user.items()))


def review(fields):
    fatigue = fields["recovery"] == "tired" or fields["effort"] == "hard" or fields["performance"] == "below"
    options = [] if fatigue else ["consolidate"]
    if fatigue or fields["effort"] == "steady":
        options.append("rest")
    if fields["tail"]:
        if fatigue:
            options.append("recover")
        if fields["minutes"] <= 45:
            options.append("short")
    if not fatigue and not fields["timed"]:
        options.append("progress")
        if fields["effort"] == "easy" and fields["level"] in ("Advanced", "Regular"):
            options.append("pace")
    if len(options) == 1:
        options.append("consolidate" if fatigue else "rest")
    prompt = (
        "Choose one next-session adjustment for an adult. Prioritize reducing volume if tired, "
        "quality rest if first lift performance is below target, and gradual progression if easy. Consider the time budget, "
        "equipment, experience and training goal. Never shorten rest. "
        f"Feedback: {FEEDBACK[fields['effort']]}. Training data: {json.dumps(fields)}.\n"
        + "\n".join(f"{k}: {ACTIONS[k]}" for k in options)
    )
    choice = select_cue(prompt, options)
    return {"action": choice, "tip": ACTIONS[choice]}


# Persist a single aggregate. No client identifiers are stored in the database.
db_file = os.path.join(os.environ.get("STATE_DIRECTORY", "."), "visitors.sqlite3")
visits = deque()


def visitors(increment=False, client=None):
    with lock:
        if increment:
            now = time.monotonic()
            while visits and visits[0][0] < now - 60:
                visits.popleft()
            if len(visits) >= 1200 or sum(ip == client for _, ip in visits) >= 20:
                return None
            visits.append((now, client))
        with closing(sqlite3.connect(db_file)) as db:
            if increment:
                with db:
                    db.execute("UPDATE totals SET visitors = visitors + 1")
            return {"total": db.execute("SELECT visitors FROM totals").fetchone()[0]}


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

    def do_GET(self):
        if self.path != "/api/visitors":
            return self.reply(404)
        return self.reply(200, visitors())

    def do_POST(self):
        if self.path not in ("/api/coach", "/api/visitors", "/api/review") or self.headers.get("Origin") != "https://openbeastmode.com":
            return self.reply(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if self.headers.get_content_type() != "application/json" or not 0 < size <= 768:
                return self.reply(400)
            user = json.loads(self.rfile.read(size))
            if not isinstance(user, dict):
                return self.reply(400)
            if self.path == "/api/visitors":
                if user:
                    return self.reply(400)
                data = visitors(True, self.headers.get("X-Real-IP"))
                return self.reply(200 if data else 429, data)
            if self.path == "/api/review":
                key = review_key(user)
            else:
                if set(user) != {"goal", "exercise", "effort"}:
                    return self.reply(400)
                key = user["goal"], user["exercise"], user["effort"]
                if key[0] not in GOALS or key[1] not in EXERCISES or key[2] not in FEEDBACK:
                    return self.reply(400)
        except (ValueError, TypeError, RecursionError):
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
            data = review(user) if self.path == "/api/review" else coach(*key)
            with lock:
                if len(cache) >= 512:
                    cache.pop(next(iter(cache)))
                cache[key] = data
        except (ValueError, KeyError, TypeError, OSError):
            return self.reply(503)
        finally:
            inference.release()
        self.reply(200, data)


if __name__ == "__main__":
    with closing(sqlite3.connect(db_file)) as db:
        with db:
            db.execute("CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY, visitors INTEGER NOT NULL)")
            db.execute("INSERT OR IGNORE INTO totals VALUES (1, 0)")
    ThreadingHTTPServer(("127.0.0.1", 9187), Handler).serve_forever()

