"""Optional Open Beast Mode membership. Only Caddy on loopback may call this app."""
from collections import OrderedDict, deque
from contextlib import closing
from datetime import date
import hashlib
import hmac
from http import HTTPStatus
from http.cookies import SimpleCookie, CookieError
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys
import threading
import time
import unicodedata

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SITE = "https://openbeastmode.com"
COOKIE = "__Host-obm"
TTL = 14 * 86400
MAX_DOCUMENT = 4 * 1024 * 1024
MAX_BODY = MAX_DOCUMENT + 8192
AUTH = {"register", "login", "recover"}
ACTIONS = AUTH | {"race", "social", "collection", "session", "sync", "logout", "delete", "password"}
USER = re.compile(r"[a-z0-9][a-z0-9_]{2,23}", re.ASCII)


class Failure(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code


def require(ok, status=400, code="invalid"):
    if not ok:
        raise Failure(status, code)


def password_bytes(text):
    require(type(text) is str and len(text) <= 256)
    text = unicodedata.normalize("NFC", text)
    require(10 <= len(text) <= 128 and text.strip(), 400, "password")
    return text.encode("utf-8")


def password_hash(password, salt):
    return hashlib.scrypt(password, salt=salt, n=2**15, r=8, p=3, maxmem=64 * 1024 * 1024, dklen=32)


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def pack(data):
    return json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()


def document(body):
    require("snapshot" in body)
    data = body["snapshot"]
    if data is None:
        return None
    require(type(data) is dict and data.get("format") == "openbeastmode.training"
            and data.get("version") == 1 and type(data.get("state")) is dict)
    state = data["state"]
    require(type(state.get("p")) is dict and type(state.get("archive")) is list
            and type(state.get("workoutIds")) is list and type(state.get("step")) is int
            and 0 <= state["step"] <= 16 and len(state["workoutIds"]) <= 17)
    data = pack(data)
    require(len(data) <= MAX_DOCUMENT, 413, "large")
    return data


def valid_move(value):
    return type(value) is str and re.fullmatch(r"[a-zA-Z]{1,48}", value) and value not in (
        "constructor", "toString", "prototype")


def validate_run(r):
    require(type(r) is dict and set(r) <= {"at", "date", "ids", "work", "rest", "rounds",
                                           "active", "counts", "skipped"})
    require(type(r.get("at")) is int and 0 < r["at"] < 253402300800000)
    require(type(r.get("date")) is str and re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["date"]))
    try:
        date.fromisoformat(r["date"])
    except ValueError:
        raise Failure(400, "invalid") from None
    ids = r.get("ids")
    require(type(ids) is list and 1 <= len(ids) <= 10 and all(map(valid_move, ids))
            and len(set(ids)) == len(ids))
    require(all(type(r.get(key)) is int for key in ("rounds", "work", "rest", "active")))
    require(1 <= r["rounds"] <= 5 and 1 <= r["active"] <= 9000
            and r["work"] in (10,15,20,25,30,35,40,45,50,55,60,75,90)
            and r["rest"] in (10,15,20,25,30,35,40,45,60,75,90,120))
    if "counts" in r or "skipped" in r:
        counts = r.get("counts")
        require(type(counts) is list and len(counts) == len(ids)
                and all(type(n) is int and 0 <= n <= 2*r["rounds"] for n in counts)
                and type(r.get("skipped")) is int and 0 <= r["skipped"] <= 100
                and 0 < sum(counts)*r["work"] <= r["active"])


def validate_trial(item):
    require(type(item) is dict and set(item) - {"capacity"} ==
            {"at", "date", "code", "level", "light", "unit", "elapsed", "moves"})
    if "capacity" in item:
        require(item["code"] == "push" and type(item["capacity"]) is int and
                0 <= item["capacity"] <= 150)
    require(type(item["at"]) is int and 0 < item["at"] < 253402300800000)
    require(type(item["date"]) is str and re.fullmatch(r"\d{4}-\d{2}-\d{2}", item["date"]))
    try:
        date.fromisoformat(item["date"])
    except ValueError:
        raise Failure(400, "invalid") from None
    require(item["code"] in ("titan", "core", "zero", "push") and
            type(item["level"]) is int and item["level"] in (0, 1, 2) and
            type(item["light"]) is bool and item["unit"] in ("kg", "lb") and
            type(item["elapsed"]) is int and 0 <= item["elapsed"] <= 604800)
    moves = item["moves"]
    require(type(moves) is list and 1 <= len(moves) <= 7)
    seen = set()
    for move in moves:
        require(type(move) is dict and set(move) == {"id", "sets"} and
                valid_move(move["id"]) and move["id"] not in seen and
                type(move["sets"]) is list and 1 <= len(move["sets"]) <=
                (20 if item["code"] == "push" and len(moves) == 1 and move["id"] == "push" else 5))
        seen.add(move["id"])
        for entry in move["sets"]:
            require(type(entry) is dict and set(entry) == {"reps", "load", "effort"} and
                    type(entry["reps"]) is int and 1 <= entry["reps"] <= 1000 and
                    entry["effort"] in ("easy", "steady", "hard", "") and
                    (entry["load"] is None or type(entry["load"]) in (int, float)
                     and 0 <= entry["load"] <= 2500))


INVITES_PER_DAY = 3
GOALS = {"titan": 36, "core": 12, "zero": 24, "push": 100}


def challenge_totals(trials):
    # A synced record is a self-report. Never accept a score or a rank from the client.
    scores = dict.fromkeys(GOALS, 0)
    daily = {}
    for trial in trials:
        code = trial["code"]
        if code == "push":
            day = trial["date"]
            daily[day] = daily.get(day, 0) + sum(
                s["reps"] for m in trial["moves"] if m["id"] in ("push", "pause")
                for s in m["sets"])
            scores[code] = max(scores[code], daily[day])
        else:
            scores[code] += 1
    return {k:min(n,GOALS[k]) for k,n in scores.items()}


def points(scores):
    return (sum(v*100//GOALS[k] for k,v in scores.items()),
            sum(v==GOALS[k] for k,v in scores.items()))


class Limit:
    """Bounded buckets. Raw client addresses never go to disk."""
    def __init__(self):
        self.lock = threading.Lock()
        self.table = OrderedDict()

    def allow(self, bucket, count, interval):
        now = time.monotonic()
        with self.lock:
            q = self.table.setdefault(bucket, deque())
            self.table.move_to_end(bucket)
            while len(self.table) > 8192:
                self.table.popitem(last=False)
            while q and q[0] <= now - interval:
                q.popleft()
            require(len(q) < count, 429, "wait")
            q.append(now)


class Arena:
    """One queue entry or live ranked match per account, under race's write lock."""
    LEASE = 9000
    BOT_AFTER = 15000
    # Each sport has an independent rating. New accounts start at 1000.
    TIERS = {
        "push":   ((0,10),(1050,15),(1100,20),(1200,30),(1300,40),(1400,50),(1500,75),(1600,100)),
        "squat":  ((0,15),(1050,20),(1100,25),(1200,30),(1300,40),(1400,50),(1500,75),(1600,100)),
        "situp":  ((0,15),(1050,20),(1100,25),(1200,35),(1300,45),(1400,60),(1500,80),(1600,100)),
    }
    FRIEND_TARGETS = {
        "push": (10,15,30,50,100),
        "squat": (15,20,30,50,100),
        "situp": (15,20,30,50,100),
    }

    @classmethod
    def tier(cls,move,rating):
        tiers=cls.TIERS[move]
        target=tiers[0][1]
        for threshold,reps in tiers[1:]:
            if rating<threshold:
                return dict(target=target,nextRating=threshold,nextTarget=reps)
            target=reps
        return dict(target=target,nextRating=None,nextTarget=None)

    @classmethod
    def match_format(cls,move,rating):
        # Draw once under the pairing write lock. Both players see this race on reconnect.
        seconds=secrets.choice((30,60,90,0,0,0))
        if seconds:
            return 0,seconds
        return cls.tier(move,rating)["target"],60

    READY = 60000

    @staticmethod
    def ratings(db, uid):
        return {r["move"]:dict(r) for r in db.execute(
            "SELECT move,rating,played,wins FROM arena_ratings WHERE account=?", (uid,))}

    @classmethod
    def validate_invite(cls,body):
        target=body.get("target",0)
        seconds=body.get("seconds",60)
        move=body.get("move")
        require(isinstance(move,str) and move in cls.FRIEND_TARGETS)
        allowed=(0,*cls.FRIEND_TARGETS[move])
        require(type(target) is int and target in allowed
                and type(seconds) is int and seconds in (30,60,90)
                and (not target or seconds==60))
        return move,target,seconds

    @staticmethod
    def bot_plan(move, rating, mode=60):
        # A full schedule is drawn once, before readiness. Opponent pace never
        # reacts to the player's reps, connection speed or polling frequency.
        base,low,high={"push":(16,5,48),"squat":(21,7,50),"situp":(17,6,48)}[move]
        factor=2**(max(-600,min(600,rating-1000))/300)
        target=max(low,min(high,round(base*factor*(94+secrets.randbelow(13))/100)))
        pace=target
        if mode<0:
            target=-mode
        elif mode!=60:
            target=max(1,round(pace*mode/60*(1.1 if mode==30 else .92)))
        weights=[]
        for i in range(target):
            tempo=90+secrets.randbelow(24)+round(i*24/target)
            if i and i%max(3,target//3)==0:
                tempo+=65
            weights.append(tempo)
        finish=56500+secrets.randbelow(2951)
        if mode<0:
            finish=round(finish*target/pace*(1+min(.5,target/pace*.05)))
        else:
            finish=finish*mode//60
        total=sum(weights)
        ticks=[]
        acc=0
        for weight in weights:
            acc+=weight
            ticks.append(round(finish*acc/total))
        return ticks

    @staticmethod
    def bot_score(ticks,start,ms):
        if not start or ms<=start:
            return 0
        return sum(t<=ms-start for t in json.loads(ticks))

    @staticmethod
    def finish(db, ref, ms, leaving=None):
        game=db.execute("""SELECT r.*,a.host_rating,a.guest_rating,b.ticks FROM arena_matches a
                           JOIN races r USING(ref) LEFT JOIN arena_bots b USING(ref) WHERE a.ref=? AND a.shift IS NULL""",
                        (ref,)).fetchone()
        if not game:
            return
        bot=game["ticks"] is not None
        a,b=game["host_score"],game["guest_score"]
        if bot:
            b=Arena.bot_score(game["ticks"],game["start"],ms)
            db.execute("UPDATE races SET guest_score=? WHERE ref=?",(b,ref))
        started=0<game["start"]<=ms
        forfeit=bool(leaving and started)
        if not started:
            result="stop"
        elif game["target"] and not forfeit and max(a,b)<game["target"]:
            result="stop"
        elif forfeit:
            result="guest" if leaving==game["host"] else "host"
        else:
            result="host" if a>b else "guest" if a<b else "tie"
        # Empty rounds are neutral. Matched-rating bots carry half the weight.
        shift=0
        if started and result!="stop" and (a or b):
            if result!="tie":
                gap=max(-1200,min(1200,game["guest_rating"]-game["host_rating"]))
                expected=1/(1+10**(gap/400))
                shift=round((12 if bot else 24)*((1 if result=="host" else 0)-expected))
                shift=max(-game["host_rating"],shift)
                if not bot:
                    shift=min(game["guest_rating"],shift)
            for side,change in (("host",shift),("guest",-shift)):
                if bot and side=="guest":
                    continue
                db.execute("""INSERT INTO arena_ratings(account,move,rating,played,wins)
                              VALUES(?,?,?,1,?) ON CONFLICT(account,move) DO UPDATE SET
                              rating=excluded.rating, played=played+1, wins=wins+excluded.wins""",
                           (game[side],game["move"],game[side+"_rating"]+change,int(result==side)))
        db.execute("UPDATE races SET result=? WHERE ref=?", (result,ref))
        db.execute("UPDATE arena_matches SET shift=?,forfeited=? WHERE ref=?",(shift,forfeit,ref))
        db.execute("DELETE FROM arena_seats WHERE ref=?",(ref,))

    @classmethod
    def sweep(cls, db, ms):
        db.execute("DELETE FROM arena_seats WHERE ref IS NULL AND seen<=?", (ms-cls.LEASE,))
        due=db.execute("""SELECT ref FROM arena_matches WHERE shift IS NULL AND deadline<=?""",
                       (ms,)).fetchall()
        for row in due:
            cls.finish(db,row["ref"],ms)

    @classmethod
    def search(cls, db, uid, body, ms):
        op,request=body["op"],body.get("request")
        require(type(request) is str and re.fullmatch("[a-f0-9]{32}",request))
        seat=db.execute("SELECT * FROM arena_seats WHERE account=?", (uid,)).fetchone()
        if op=="cancel":
            if seat and seat["request"]==request:
                if not seat["ref"]:
                    db.execute("DELETE FROM arena_seats WHERE account=?", (uid,))
                else:
                    # A cancel can cross a pairing response. Never cancel a started race.
                    ref=seat["ref"]
                    if db.execute("SELECT start FROM races WHERE ref=?",(ref,)).fetchone()[0]:
                        return ref,None
                    cls.finish(db,ref,ms,uid)
            return None,None
        if seat and seat["ref"]:
            return seat["ref"],None
        if op=="find":
            move=body.get("move")
            require(isinstance(move, str) and move in cls.TIERS)
            if not seat or request!=seat["request"]:
                rating=cls.ratings(db,uid).get(move,{}).get("rating",1000)
                db.execute("""INSERT OR REPLACE INTO arena_seats
                           (account,request,move,rating,entered,seen,mode) VALUES(?,?,?,?,?,?,0)""",
                           (uid,request,move,rating,ms,ms))
                seat=db.execute("SELECT * FROM arena_seats WHERE account=?", (uid,)).fetchone()
        if not seat or request!=seat["request"] or seat["move"] not in cls.TIERS:
            return None,None
        db.execute("UPDATE arena_seats SET seen=? WHERE account=?", (ms,uid))
        # A waiting seat is eligible for humans for exactly 15 seconds.
        # The same write lock covers pairing, cancellation and bot creation.
        move,rating=seat["move"],seat["rating"]
        if ms>=seat["entered"]+cls.BOT_AFTER:
            target,seconds=cls.match_format(move,rating)
            ref=secrets.token_hex(12)
            db.execute("""INSERT INTO races(ref,host,move,target,camera,expires,seconds)
                          VALUES(?,?,?,?,1,?,?)""",(ref,uid,move,target,ms//1000+604800,seconds))
            db.execute("INSERT INTO arena_matches(ref,host_rating,guest_rating,deadline) VALUES(?,?,?,?)",
                       (ref,rating,rating,ms+cls.READY))
            db.execute("INSERT INTO arena_bots(ref,ticks) VALUES(?,?)",
                       (ref,json.dumps(cls.bot_plan(move,rating,-target if target else seconds))))
            db.execute("UPDATE arena_seats SET ref=? WHERE account=?",(ref,uid))
            return ref,None
        other=db.execute("""SELECT account,rating FROM arena_seats WHERE ref IS NULL
                         AND move=? AND account<>? AND entered>? AND
                         (min(entered,?)<=? OR abs(rating-?)<=CASE WHEN min(entered,?)<=? THEN 300 ELSE 100 END)
                         ORDER BY abs(rating-?),entered LIMIT 1""",
                         (move,uid,ms-cls.BOT_AFTER,seat["entered"],ms-10000,rating,seat["entered"],ms-5000,rating)).fetchone()
        if not other:
            return None,dict(entered=seat["entered"],until=seat["entered"]+cls.BOT_AFTER,move=move,rating=rating)
        target,seconds=cls.match_format(move,min(rating,other["rating"]))
        ref=secrets.token_hex(12)
        db.execute("""INSERT INTO races(ref,host,guest,move,target,camera,expires,seconds)
                   VALUES(?,?,?,?,?,1,?,?)""",(ref,other["account"],uid,move,target,ms//1000+604800,seconds))
        db.execute("""INSERT INTO arena_matches(ref,host_rating,guest_rating,deadline)
                   VALUES(?,?,?,?)""",(ref,other["rating"],rating,ms+cls.READY))
        db.execute("UPDATE arena_seats SET ref=? WHERE account IN (?,?)",(ref,uid,other["account"]))
        return ref,None


class Members:
    def __init__(self, filename, key, origin=SITE):
        self.filename = filename
        self.origin = origin
        self.aead = AESGCM(key)
        self.limit = Limit()
        # Short-lived, opt-in session counters. Never used for public scores.
        self.live = OrderedDict()
        self.live_lock = threading.Lock()
        self.gate = threading.BoundedSemaphore(3)
        self.dummy = secrets.token_bytes(16)
        with closing(self.connect()) as db:
            db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS accounts (
                    id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt BLOB NOT NULL,
                    verifier BLOB NOT NULL, recovery BLOB NOT NULL,
                    rev INTEGER NOT NULL, snapshot BLOB, updated INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS collections (
                    account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                    rev INTEGER NOT NULL, data BLOB NOT NULL
                );
                CREATE TABLE IF NOT EXISTS duels (
                    ref TEXT PRIMARY KEY, code TEXT NOT NULL, expires INTEGER NOT NULL,
                    host TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    guest TEXT REFERENCES accounts(id) ON DELETE CASCADE,
                    invite TEXT UNIQUE, host_score INTEGER NOT NULL, guest_score INTEGER,
                    CHECK (host != guest)
                );
                CREATE INDEX IF NOT EXISTS by_host ON duels(host);
                CREATE INDEX IF NOT EXISTS by_guest ON duels(guest);
                CREATE INDEX IF NOT EXISTS expiry ON duels(expires) WHERE guest IS NULL;
                CREATE TABLE IF NOT EXISTS races (
                    ref TEXT PRIMARY KEY, invite TEXT UNIQUE, expires INTEGER NOT NULL,
                    host TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    guest TEXT REFERENCES accounts(id) ON DELETE CASCADE,
                    move TEXT NOT NULL, target INTEGER NOT NULL, camera INTEGER NOT NULL,
                    host_ready INTEGER NOT NULL DEFAULT 0, guest_ready INTEGER NOT NULL DEFAULT 0,
                    start INTEGER NOT NULL DEFAULT 0, result TEXT NOT NULL DEFAULT '',
                    host_score INTEGER NOT NULL DEFAULT 0, guest_score INTEGER NOT NULL DEFAULT 0,
                    CHECK (host != guest)
                );
                -- Keep unplayed invitation links and their quota when moving to camera-only.
                UPDATE races SET camera=1,host_ready=0,guest_ready=0
                    WHERE camera=0 AND start=0 AND result='';
                CREATE INDEX IF NOT EXISTS races_host ON races(host);
                CREATE INDEX IF NOT EXISTS races_guest ON races(guest);
                CREATE INDEX IF NOT EXISTS races_expiry ON races(expires);
                CREATE TABLE IF NOT EXISTS race_checks (
                    race TEXT NOT NULL REFERENCES races(ref) ON DELETE CASCADE,
                    side TEXT NOT NULL, ticket TEXT NOT NULL, issued INTEGER NOT NULL,
                    last_end INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY(race,side)
                );
                CREATE TABLE IF NOT EXISTS arena_ratings (
                    account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    move TEXT NOT NULL, rating INTEGER NOT NULL DEFAULT 1000,
                    played INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY(account,move)
                );
                CREATE TABLE IF NOT EXISTS arena_matches (
                    ref TEXT PRIMARY KEY REFERENCES races(ref) ON DELETE CASCADE,
                    host_rating INTEGER NOT NULL, guest_rating INTEGER NOT NULL,
                    deadline INTEGER NOT NULL, shift INTEGER, forfeited INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS arena_due ON arena_matches(deadline) WHERE shift IS NULL;
                CREATE TABLE IF NOT EXISTS arena_bots (
                    ref TEXT PRIMARY KEY REFERENCES arena_matches(ref) ON DELETE CASCADE,
                    ticks TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS arena_seats (
                    account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                    request TEXT NOT NULL, move TEXT NOT NULL, rating INTEGER NOT NULL,
                    entered INTEGER NOT NULL, seen INTEGER NOT NULL,
                    ref TEXT REFERENCES arena_matches(ref) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS arena_wait ON arena_seats(move,seen) WHERE ref IS NULL;
                CREATE INDEX IF NOT EXISTS arena_pair ON arena_seats(ref) WHERE ref IS NOT NULL;
                CREATE TABLE IF NOT EXISTS invitation_log (
                    account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                    created INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS issued_at ON invitation_log(account,created);
                CREATE TABLE IF NOT EXISTS ranking (
                    account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                    alias TEXT UNIQUE NOT NULL, points INTEGER NOT NULL, badges INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS by_points ON ranking(points DESC,alias);
                CREATE TABLE IF NOT EXISTS sessions (
                    token BLOB PRIMARY KEY, account TEXT REFERENCES accounts(id) ON DELETE CASCADE,
                    expires INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS member_sessions ON sessions(account,expires);
            """)

            for table,column in (("races","seconds"),("arena_seats","mode")):
                if column not in {row["name"] for row in db.execute(f"PRAGMA table_info({table})")}:
                    db.execute(f"ALTER TABLE {table} ADD COLUMN {column} INTEGER NOT NULL DEFAULT 60")

            # Refresh cached standings once, without changing the underlying logs.
            if db.execute("PRAGMA user_version").fetchone()[0] == 0:
                with db:
                    users = db.execute("""SELECT account FROM ranking
                        UNION SELECT host FROM duels WHERE code='push'
                        UNION SELECT guest FROM duels WHERE code='push' AND guest IS NOT NULL""").fetchall()
                    for user in users:
                        self.write_scores(db, user[0], self.totals(db, user[0]))
                    db.execute("PRAGMA user_version=1")

    def connect(self):
        db = sqlite3.connect(self.filename, timeout=4)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("PRAGMA secure_delete=ON")
        return db

    def seal(self, uid, rev, data):
        if data is None:
            return None
        nonce = secrets.token_bytes(12)
        return nonce + self.aead.encrypt(nonce, data, f"{uid}:{rev}".encode())

    def view(self, row, unchanged=False):
        result = {"id": row["id"], "name": row["name"], "rev": row["rev"]}
        if not unchanged:
            blob = row["snapshot"]
            aad = f"{row['id']}:{row['rev']}".encode()
            result["snapshot"] = None if blob is None else json.loads(
                self.aead.decrypt(blob[:12], blob[12:], aad))
        return result

    def login(self, db, uid, old, code=None):
        now = int(time.time())
        token = secrets.token_urlsafe(32)
        db.execute("DELETE FROM sessions WHERE expires<=? OR token=?", (now, old))
        db.execute("""DELETE FROM sessions WHERE account=? AND token NOT IN
            (SELECT token FROM sessions WHERE account=? ORDER BY expires DESC LIMIT 7)""", (uid, uid))
        db.execute("INSERT INTO sessions VALUES (?,?,?)", (digest(token), uid, now + TTL))
        row = db.execute("SELECT * FROM accounts WHERE id=?", (uid,)).fetchone()
        result = self.view(row)
        if code:
            result["code"] = code
        return result, token

    def auth(self, db, action, body, token, ip):
        name = body.get("name")
        require(type(name) is str and USER.fullmatch(name))
        password = password_bytes(body.get("password"))
        self.limit.allow(("name", action, name), 10, 300)
        if action == "register":
            self.limit.allow(("signup", ip), 8, 3600)
            data = document(body)
            salt = secrets.token_bytes(16)
            verifier = password_hash(password, salt)
            uid, code = secrets.token_hex(16), secrets.token_hex(16)
            blob = self.seal(uid, 1, data)
            try:
                db.execute("INSERT INTO accounts VALUES (?,?,?,?,?,?,?,?)",
                           (uid, name, salt, verifier, digest(code), 1, blob, int(time.time())))
            except sqlite3.IntegrityError:
                raise Failure(409, "taken") from None
            return self.login(db, uid, token, code)

        row = db.execute("SELECT id,salt,verifier,recovery FROM accounts WHERE name=?", (name,)).fetchone()
        if action == "login":
            value = password_hash(password, row["salt"] if row else self.dummy)
            require(row and hmac.compare_digest(value, row["verifier"]), 401, "credentials")
            db.execute("BEGIN IMMEDIATE")
            # A reset or deletion during scrypt must not mint another valid session.
            require(db.execute("SELECT 1 FROM accounts WHERE id=? AND verifier=?",
                               (row["id"], value)).fetchone(), 401, "credentials")
            return self.login(db, row["id"], token)
        code = body.get("code")
        require(type(code) is str and len(code) == 32 and row and
                hmac.compare_digest(row["recovery"], digest(code)), 401, "credentials")
        return self.rotate(db, row, password, token)

    def rotate(self, db, row, password, token):
        salt, code = secrets.token_bytes(16), secrets.token_hex(16)
        verifier = password_hash(password, salt)
        uid = row["id"]
        changed = db.execute("""UPDATE accounts SET salt=?,verifier=?,recovery=?
            WHERE id=? AND verifier=? AND recovery=?""",
            (salt, verifier, digest(code), uid, row["verifier"], row["recovery"]))
        require(changed.rowcount == 1, 401, "credentials")
        db.execute("DELETE FROM sessions WHERE account=?", (uid,))
        return self.login(db, uid, token, code)

    def collection(self, db, uid, token, body):
        # Serialize only the short read/merge/write section. A stale browser can
        # change individual stars or workouts without overwriting another device.
        db.execute("BEGIN IMMEDIATE")
        require(db.execute("SELECT 1 FROM sessions WHERE token=? AND account=? AND expires>?",
                           (token, uid, int(time.time()))).fetchone(), 401, "expired")
        row = db.execute("SELECT * FROM collections WHERE account=?", (uid,)).fetchone()
        rev = row["rev"] if row else 0
        operations = body.get("changes", [])
        require(type(operations) is list and len(operations) <= 100)
        if not operations and body.get("rev") == rev:
            return {"id": uid, "rev": rev}
        scope = "collection:" + uid
        if row:
            blob = row["data"]
            state = json.loads(self.aead.decrypt(blob[:12], blob[12:], f"{scope}:{rev}".encode()))
        else:
            state = {"stars": [], "runs": []}
        if operations:
            stars = dict.fromkeys(state["stars"])
            runs = {r["at"]: r for r in state["runs"]}
            trials = {r["at"]: r for r in state.get("trials", [])}
            for change in operations:
                require(type(change) is dict and set(change) <= {"stars", "add", "remove", "trials", "drop"})
                inserts, deletes = change.get("trials", []), change.get("drop", [])
                require(type(inserts) is list and type(deletes) is list)
                for trial in inserts:
                    validate_trial(trial)
                    trials.setdefault(trial["at"], trial)
                for at in deletes:
                    require(type(at) is int)
                    trials.pop(at, None)
                updates, added, removed = (change.get("stars", {}), change.get("add", []),
                                           change.get("remove", []))
                require(type(updates) is dict and type(added) is list and type(removed) is list)
                for move, chosen in updates.items():
                    require(valid_move(move) and type(chosen) is bool)
                    if chosen:
                        stars[move] = None
                    else:
                        stars.pop(move, None)
                for item in added:
                    validate_run(item)
                    runs.setdefault(item["at"], item)
                for at in removed:
                    require(type(at) is int)
                    runs.pop(at, None)
            require(len(stars) <= 500 and len(runs) <= 10000, 413, "large")
            state = {"stars": list(stars), "runs": [runs[k] for k in sorted(runs, reverse=True)]}
            state["trials"] = [trials[k] for k in sorted(trials, reverse=True)]
            raw = pack(state)
            require(len(raw) <= MAX_DOCUMENT, 413, "large")
            rev += 1
            db.execute("""INSERT INTO collections(account,rev,data) VALUES(?,?,?)
                        ON CONFLICT(account) DO UPDATE SET rev=excluded.rev,data=excluded.data""",
                       (uid, rev, self.seal(scope, rev, raw)))
            if any(op.get("trials") or op.get("drop") for op in operations):
                self.update_scores(db,uid,state["trials"])
        return {"id": uid, "rev": rev, **state}

    # Only a participant's score for this particular duel is shared. Full
    # collections stay encrypted and are never scanned to build the leaderboard.
    def totals(self, db, uid):
        row = db.execute("SELECT * FROM collections WHERE account=?", (uid,)).fetchone()
        if not row:
            return challenge_totals([])
        blob = row["data"]
        aad = f"collection:{uid}:{row['rev']}".encode()
        return challenge_totals(json.loads(self.aead.decrypt(blob[:12], blob[12:], aad)).get("trials", []))

    def update_scores(self, db, uid, trials):
        self.write_scores(db, uid, challenge_totals(trials))

    @staticmethod
    def write_scores(db, uid, totals):
        db.execute("UPDATE ranking SET points=?,badges=? WHERE account=?", (*points(totals), uid))
        for slot in ("host", "guest"):
            db.execute(f"""UPDATE duels SET {slot}_score=CASE code
                        WHEN 'titan' THEN ? WHEN 'core' THEN ? WHEN 'zero' THEN ? ELSE ? END
                        WHERE {slot}=?""", (*totals.values(), uid))

    def board(self, db, uid):
        top = db.execute("""SELECT alias,points,badges FROM ranking
                          ORDER BY points DESC,alias LIMIT 50""").fetchall()
        rows = []
        for i, r in enumerate(top):
            if not i or r["points"] != top[i-1]["points"]:
                rank = i + 1
            rows.append(dict(r, rank=rank))
        mine = db.execute("""SELECT alias,points,badges,
                          (SELECT count(*)+1 FROM ranking b WHERE b.points>a.points) AS rank
                          FROM ranking a WHERE account=?""", (uid,)).fetchone() if uid else None
        return {"top": rows, "mine": dict(mine) if mine else None}

    def counters(self, ref, uid, update=None):
        now = time.monotonic()
        key = (ref,uid)
        with self.live_lock:
            while self.live:
                expires = next(iter(self.live.values()))[0]
                if expires > now and len(self.live) < 8192:
                    break
                self.live.popitem(last=False)
            if update is not None:
                self.live.pop(key, None)
                if update["status"] != "exit":
                    self.live[key] = (now+15,update)
            return self.live.get(key,(0,None))[1]

    def pulse(self, db, uid, body):
        ref = body.get("ref")
        require(type(ref) is str and re.fullmatch("[0-9a-f]{16}",ref))
        pair = db.execute("""SELECT host,guest,code FROM duels
                          WHERE ref=? AND guest IS NOT NULL AND (host=? OR guest=?)""",
                          (ref,uid,uid)).fetchone()
        require(pair and body.get("code") == pair["code"], 404, "closed")
        peer = pair["guest"] if pair["host"] == uid else pair["host"]
        status, sets, total = (body.get(k) for k in ("status","sets","total"))
        require(status in ("work","rest","paused","done","exit") and
                type(sets) is int and type(total) is int and 0 <= sets <= total <= 40 and total > 0)
        require(status!="done" or sets==total)
        self.counters(ref,uid,dict(status=status,sets=sets,total=total))
        return {"peer":self.counters(ref,peer)}

    @staticmethod
    def camera_events(db, race, side, ms, body, reply):
        """Validate a short ordered batch. Never accept absolute camera scores.

        The server binds a single-use ticket to the race and participant.
        Phase offsets come from the device, so this limits replay and bursts,
        not a guarantee of the physical exercise. No images or pose data.
        """
        ref = race["ref"]
        row = db.execute("SELECT * FROM race_checks WHERE race=? AND side=?", (ref,side)).fetchone()
        expired = not row or ms-row["issued"]>15000
        previous = row["last_end"] if row else 0
        n = race["me"]
        if "events" in body or "score" in body:
            batch = body.get("events")
            elapsed = ms-race["start"]
            valid = (not expired and "score" not in body and elapsed>=0
                     and body.get("ticket")==row["ticket"] and type(body.get("base")) is int
                     and body["base"]==n and type(batch) is list and 1<=len(batch)<=3
                     # Require the knee-tracking revision for push-up batches.
                     and (race["move"]!="push" or body.get("motion")==5)
                     and (race["move"]!="squat" or body.get("motion")==6))
            if valid:
                for event in batch:
                    if (type(event) is not list or len(event)!=3
                            or not all(type(x) is int for x in event)):
                        valid=False
                        break
                    begin,turn,end=event
                    if not (0<=begin and begin>=previous-120 and turn>=previous+100
                            and turn-begin>=120 and end-turn>=100 and 440<=end-begin<=12200
                            and previous+440<=end and elapsed-4500<=end<=elapsed+300
                            and end<=race["end"]-race["start"]
                            and end>=row["issued"]-race["start"]-350):
                        valid=False
                        break
                    previous=end
            if valid and n+len(batch)<=min(race["target"] or race["seconds"]*1000//440,(elapsed+100)//440):
                n+=len(batch)
            else:
                reply["rejected"]=True
                previous=row["last_end"] if row else 0
        if expired or ms-row["issued"]>=9500 or n!=race["me"]:
            ticket=secrets.token_urlsafe(18)
            db.execute("""INSERT INTO race_checks(race,side,ticket,issued,last_end)
                          VALUES(?,?,?,?,?) ON CONFLICT(race,side) DO UPDATE SET
                          ticket=excluded.ticket,issued=excluded.issued,last_end=excluded.last_end""",
                       (ref,side,ticket,ms,previous))
        else:
            ticket=row["ticket"]
        reply["ticket"]=ticket
        return n

    def race(self, db, uid, token, body):
        """Friend and Arena races share the same countdown and camera validation."""
        op = body.get("op")
        require(op in ("list","create","preview","accept","poll","ready","stop","find","seek","cancel"))
        require(body.get("camera",True) is True)
        self.limit.allow(("race", uid), 115, 60)
        db.execute("BEGIN IMMEDIATE")
        ms = int(time.time()*1000)
        now = ms // 1000
        require(db.execute("SELECT 1 FROM sessions WHERE token=? AND account=? AND expires>?",
                           (token,uid,now)).fetchone(), 401, "expired")
        issued = [r[0] for r in db.execute("""SELECT created FROM invitation_log
                  WHERE account=? AND created>? ORDER BY created""", (uid,now-86400))]
        reply = {"now":ms, "left":max(0,INVITES_PER_DAY-len(issued)),
                 "next":(issued[0]+86400)*1000 if issued else None}

        Arena.sweep(db,ms)
        if op=="list":
            reply["ratings"]=Arena.ratings(db,uid)
            reply["tiers"]={move:Arena.tier(move,reply["ratings"].get(move,{}).get("rating",1000))
                            for move in Arena.TIERS}
            reply["pushTier"]=reply["tiers"]["push"]  # cached Arena clients

        def view(r):
            mine = "host" if r["host"] == uid else "guest"
            peer = "guest" if mine == "host" else "host"
            end = r["start"] + (1800000 if r["target"] else r["seconds"]*1000) if r["start"] else 0
            result = r["result"]
            if not result and end and ms >= end:
                delta = r["host_score"] - r["guest_score"]
                result = "stop" if r["target"] else ("host" if delta>0 else "guest" if delta<0 else "tie")
            if result in ("host","guest"):
                result = "win" if result == mine else "loss"
            game=db.execute("""SELECT a.*,b.ticks FROM arena_matches a
                             LEFT JOIN arena_bots b USING(ref) WHERE a.ref=?""", (r["ref"],)).fetchone()
            bot=bool(game and game["ticks"] is not None)
            ranked=None
            if game:
                ranked=dict(bot=bot,rating=game[mine+"_rating"],peer=game[peer+"_rating"],
                            deadline=game["deadline"],forfeited=bool(game["forfeited"]),
                            change=(game["shift"] or 0)*(1 if mine=="host" else -1))
            return dict(ranked=ranked,ref=r["ref"], move=r["move"], target=r["target"], seconds=r["seconds"], camera=bool(r["camera"]),
                        link=r["invite"] if mine=="host" else None, paired=bot or bool(r["guest"]),
                        ready=r[mine+"_ready"]>ms, otherReady=bot or r[peer+"_ready"]>ms,
                        start=r["start"], end=end, result=result,
                        me=r[mine+"_score"], other=Arena.bot_score(game["ticks"],r["start"],ms)
                        if bot and not result else r[peer+"_score"])

        if op in ("list","create","accept"):
            db.execute("DELETE FROM races WHERE expires<=?", (now,))
            records = db.execute("""SELECT * FROM races WHERE (host=? OR guest=?) AND result<>'stop'
                                    ORDER BY rowid DESC""",(uid,uid))
            active,recent=[],[]
            for row in records:
                if row["result"] and len(recent)>=5:
                    continue
                item=view(row)
                if not item["result"]:
                    active.append(item)
                elif item["result"]!="stop" and len(recent)<5:
                    recent.append(item)
            if op=="list":
                return dict(reply,races=active,recent=recent)
            if op=="create":
                move,count,seconds=Arena.validate_invite(body)
                camera=body.get("camera")
                require(camera is True)
                for r in active:
                    if r["link"] and r["seconds"]==seconds and (r["move"],r["target"],r["camera"]) == (move,count,camera):
                        return dict(reply,race=r)
                require(len(issued)<INVITES_PER_DAY,429,"daily")
            require(sum(not r["ranked"] for r in active)<10,409,"full")
        if op in ("find","seek","cancel"):
            if op=="find":
                self.limit.allow(("arena",uid),15,60)
                db.execute("DELETE FROM races WHERE expires<=?", (now,))
            ref,queue=Arena.search(db,uid,body,ms)
            if not ref:
                return dict(reply,queue=queue)
        elif op=="create":
            db.execute("DELETE FROM invitation_log WHERE account=? AND created<=?", (uid,now-86400))
            db.execute("INSERT INTO invitation_log VALUES(?,?)",(uid,now))
            reply["left"]-=1
            ref = secrets.token_hex(12)
            db.execute("""INSERT INTO races(ref,host,invite,move,target,camera,expires,seconds)
                       VALUES (?,?,?,?,?,?,?,?)""",
                       (ref,uid,secrets.token_urlsafe(24),move,count,1,now+604800,seconds))
        elif op in ("preview","accept"):
            link = body.get("link")
            require(type(link) is str and len(link)==32)
            offer = db.execute("SELECT * FROM races WHERE invite=? AND expires>?",(link,now)).fetchone()
            require(offer and not offer["guest"] and not offer["result"],404,"closed")
            if op=="preview":
                return dict(reply,race=view(offer))
            require(offer["host"]!=uid,409,"closed")
            ref = offer["ref"]
            db.execute("UPDATE races SET guest=?,invite=NULL,expires=? WHERE ref=?",(uid,now+604800,ref))
        else:
            ref = body.get("ref")
            require(type(ref) is str and len(ref)==24)

        def read():
            r = db.execute("SELECT * FROM races WHERE ref=? AND expires>? AND (host=? OR guest=?)",
                           (ref,now,uid,uid)).fetchone()
            require(r,404,"closed")
            return r
        row = read()
        race = view(row)
        if race["result"]:
            return dict(reply,race=race)
        side = "host" if row["host"] == uid else "guest"
        if op=="stop":
            if race["ranked"]:
                Arena.finish(db,ref,ms,uid)
            else:
                db.execute("UPDATE races SET result='stop',invite=NULL WHERE ref=?", (ref,))
        elif op=="ready" and not race["start"]:
            require(race["paired"] and type(body.get("ready")) is bool)
            # Both clients must still be present. An abandoned lobby cannot start hours later.
            ready = body["ready"]
            start = ms+8000 if ready and race["otherReady"] else 0
            if start and race["ranked"]:
                duration=1800000 if race["target"] else race["seconds"]*1000
                if race["target"] and race["ranked"]["bot"]:
                    ticks=db.execute("SELECT ticks FROM arena_bots WHERE ref=?",(ref,)).fetchone()[0]
                    duration=min(duration,json.loads(ticks)[-1])
                db.execute("UPDATE arena_matches SET deadline=? WHERE ref=?",(start+duration,ref))
            db.execute(f"UPDATE races SET {side}_ready=?,start=?,expires=? WHERE ref=?",
                       (ms+10000 if ready else 0,start,now+604800,ref))
        elif op=="poll":
            if race["start"]:
                require(race["camera"])
                n=self.camera_events(db,race,side,ms,body,reply)
                cap = min(race["target"] or race["seconds"]*1000//440,(ms-race["start"])//400)
                if race["me"] < n <= cap:
                    result = side if n==race["target"] and not race["ranked"] else ""
                    db.execute(f"UPDATE races SET {side}_score=?,result=? WHERE ref=?", (n,result,ref))
                    if race["ranked"] and n==race["target"]:
                        Arena.finish(db,ref,ms)
            elif not race["start"] and race["ready"] and body.get("present") is True:
                db.execute(f"UPDATE races SET {side}_ready=? WHERE ref=?",(ms+10000,ref))
        return dict(reply,race=view(read()))

    def social(self, db, uid, token, body):
        op = body.get("op")
        now = int(time.time())
        read = op in ("board", "list", "pulse")
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if uid:
            require(db.execute("SELECT 1 FROM sessions WHERE token=? AND account=? AND expires>?",
                               (token,uid,now)).fetchone(), 401, "expired")
        if op == "board":
            return self.board(db, uid)
        require(uid, 401, "expired")
        if op == "pulse":
            self.limit.allow(("pulse",uid), 100, 60)
            return self.pulse(db, uid, body)
        if not read:
            self.limit.allow(("social",uid), 40, 60)
            db.execute("DELETE FROM duels WHERE guest IS NULL AND expires<=?", (now,))
        if op in ("publish", "hide"):
            if op == "publish":
                db.execute("""INSERT INTO ranking VALUES(?,?,?,?)
                           ON CONFLICT(account) DO NOTHING""",
                           (uid,secrets.token_hex(5).upper(),*points(self.totals(db, uid))))
            else:
                db.execute("DELETE FROM ranking WHERE account=?", (uid,))
            return self.board(db, uid)
        def alias(account):
            return hashlib.sha256(("duel:"+account).encode()).hexdigest()[:8].upper()
        offer = None
        issued = [row[0] for row in db.execute("""SELECT created FROM invitation_log
                  WHERE account=? AND created>? ORDER BY created""", (uid,now-86400))]
        selected = None
        if op == "create":
            code = body.get("code")
            require(type(code) is str and code in GOALS)
            previous = db.execute("""SELECT ref FROM duels WHERE host=? AND guest IS NULL
                                AND code=? ORDER BY rowid DESC LIMIT 1""",(uid,code)).fetchone()
            if previous:
                selected = previous["ref"]
                op = "list"
            else:
                require(len(issued) < INVITES_PER_DAY,429,"daily")
        if op in ("create", "accept"):
            require(db.execute("""SELECT count(*) FROM duels WHERE host=? OR guest=?""",
                               (uid,uid)).fetchone()[0] < 20, 409, "full")
        if op == "create":
            db.execute("DELETE FROM invitation_log WHERE account=? AND created<=?", (uid,now-86400))
            db.execute("INSERT INTO invitation_log VALUES(?,?)",(uid,now))
            issued.append(now)
            selected = secrets.token_hex(8)
            db.execute("INSERT INTO duels VALUES(?,?,?,?,?,?,?,?)",
                       (selected, code, now+604800, uid, None,
                        secrets.token_urlsafe(24), self.totals(db,uid)[code], None))
        elif op == "leave":
            ref = body.get("ref")
            require(type(ref) is str)
            db.execute("DELETE FROM duels WHERE ref=? AND (host=? OR guest=?)",(ref,uid,uid))
        elif op in ("list","accept"):
            invite = body.get("invite")
            if invite is not None or op == "accept":
                require(type(invite) is str and re.fullmatch(r"[A-Za-z0-9_-]{32}", invite))
                item = db.execute("""SELECT host,ref,code FROM duels
                                  WHERE invite=? AND guest IS NULL AND expires>?""",(invite,now)).fetchone()
                if not item or item["host"] == uid:
                    offer = "closed"
                else:
                    other, ref, code = item
                    exists = db.execute("""SELECT 1 FROM duels WHERE code=? AND
                        ((host=? AND guest=?) OR (guest=? AND host=?))""",(code,uid,other,uid,other)).fetchone()
                    if exists:
                        offer = "closed"
                    elif op == "accept":
                        selected = ref
                        db.execute("UPDATE duels SET guest=?,guest_score=?,invite=NULL WHERE ref=?",
                                   (uid,self.totals(db,uid)[code],ref))
                    else:
                        offer = {"code":code, "alias":alias(other)}
        else:
            raise Failure(400,"invalid")
        pairs = []
        for row in db.execute("""SELECT * FROM duels WHERE (host=? OR guest=?)
                              AND (guest IS NOT NULL OR expires>?) ORDER BY rowid DESC""",(uid,uid,now)):
            a,b = ("host","guest") if row["host"] == uid else ("guest","host")
            live = self.counters(row["ref"],row[b]) if row[b] else None
            pairs.append(dict(ref=row["ref"],live=live,alias=alias(row[b]) if row[b] else None,code=row["code"],me=row[a+"_score"],peer=row[b+"_score"],
                              invite=row["invite"],expires=row["expires"] if row["invite"] else None))
        return {"pairs":pairs,"offer":offer,"alias":alias(uid),"selected":selected,
                "left":max(0,INVITES_PER_DAY-len(issued)),
                "reset":issued[0]+86400 if len(issued)>=INVITES_PER_DAY else None}

    def handle(self, db, action, body, token, ip):
        if action == "social" and body.get("op") == "board" and not body.get("id"):
            return self.social(db, None, token, body), None
        if action in AUTH:
            return self.auth(db, action, body, token, ip)
        if action == "logout":
            db.execute("DELETE FROM sessions WHERE token=?", (token,))
            return {"ok": True}, ""
        row = db.execute("""SELECT a.* FROM accounts a JOIN sessions s ON s.account=a.id
                             WHERE s.token=? AND s.expires>?""", (token, int(time.time()))).fetchone()
        require(row, 401, "expired")
        uid = row["id"]
        require(body.get("id") == uid, 401, "expired")
        if action == "race":
            return self.race(db, uid, token, body), None
        if action == "social":
            return self.social(db, uid, token, body), None
        if action == "collection":
            return self.collection(db, uid, token, body), None
        if action == "session":
            return self.view(row, body.get("rev") == row["rev"]), None
        if action == "sync":
            data = document(body)
            rev = body.get("rev")
            require(type(rev) is int and 1 <= rev < 2**52)
            if rev != row["rev"]:
                raise Failure(409, "conflict")
            blob = self.seal(uid, rev + 1, data)
            changed = db.execute("""UPDATE accounts SET rev=rev+1,snapshot=?,updated=?
                WHERE id=? AND rev=? AND EXISTS (SELECT 1 FROM sessions
                WHERE token=? AND account=? AND expires>?)""",
                (blob, int(time.time()), uid, rev, token, uid, int(time.time())))
            require(changed.rowcount == 1, 409, "conflict")
            return {"rev": rev + 1, "id": uid}, None
        self.limit.allow(("password", uid), 8, 600)
        value = password_hash(password_bytes(body.get("current")), row["salt"])
        require(hmac.compare_digest(value, row["verifier"]), 401, "credentials")
        if action == "password":
            return self.rotate(db, row, password_bytes(body.get("password")), token)
        require(action == "delete" and body.get("confirm") == row["name"])
        deleted = db.execute("DELETE FROM accounts WHERE id=? AND verifier=? AND rev=?",
                             (uid, value, body.get("rev") if type(body.get("rev")) is int else 0))
        require(deleted.rowcount == 1, 409, "conflict")
        return {"ok": True}, ""

    def request(self, env):
        uri = env.get("PATH_INFO", "")
        action = uri.split("/")[-1]
        require(action in ACTIONS and uri == "/api/account/" + action, 404)
        require(env["REQUEST_METHOD"] == "POST", 405)
        require(env.get("HTTP_ORIGIN") == self.origin and env.get("HTTP_X_OBM") == "1"
                and env.get("HTTP_SEC_FETCH_SITE", "same-origin") == "same-origin", 403)
        require(env.get("CONTENT_TYPE", "").split(";")[0].strip() == "application/json", 415)
        length = int(env.get("CONTENT_LENGTH") or 0)
        require(0 < length <= (MAX_BODY if action in {"register","sync","collection"} else 4096), 413, "large")
        ip = env.get("HTTP_X_REAL_IP", env.get("REMOTE_ADDR", ""))
        self.limit.allow(("ip", ip), 250, 60)
        auth = action in AUTH or action in {"password", "delete"}
        if auth:
            self.limit.allow(("auth", ip), 24, 300)
            self.limit.allow("global", 100, 60)
        jar = SimpleCookie()
        jar.load(env.get("HTTP_COOKIE", ""))
        token = digest(jar[COOKIE].value) if COOKIE in jar else b""
        data = json.loads(env["wsgi.input"].read(length))
        require(type(data) is dict)
        if auth:
            require(self.gate.acquire(blocking=False), 429, "wait")
        try:
            with closing(self.connect()) as db, db:
                return self.handle(db, action, data, token, ip)
        finally:
            if auth:
                self.gate.release()

    def __call__(self, env, start_response):
        headers = [("Content-Type", "application/json; charset=utf-8"),
                   ("Cache-Control", "no-store, private"), ("X-Content-Type-Options", "nosniff")]
        status = 200
        try:
            result, token = self.request(env)
            if token is not None:
                headers.append(("Set-Cookie", f"{COOKIE}={token}; Max-Age={TTL if token else 0}; "
                                "Path=/; Secure; SameSite=Strict; HttpOnly"))
            raw = pack(result)
        except Failure as error:
            raw, status = pack({"error": error.code}), error.status
        except (ValueError, TypeError, RecursionError, OverflowError, CookieError):
            raw, status = pack({"error": "invalid"}), 400
        except Exception as error:
            # Never put request bodies, credentials or private history in logs.
            print("Membership error", type(error).__name__, file=sys.stderr)
            raw, status = pack({"error": "unavailable"}), 503
        headers.append(("Content-Length", str(len(raw))))
        start_response(f"{status} {HTTPStatus(status).phrase}", headers)
        return [raw]


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent / "vendor"))
    from waitress import serve
    key = (Path(os.environ["CREDENTIALS_DIRECTORY"]) / "workouts.key").read_bytes()
    api = Members(Path(os.environ["STATE_DIRECTORY"]) / "members.sqlite3", key)
    serve(api, host="127.0.0.1", port=9188, threads=5, connection_limit=48,
          max_request_body_size=MAX_BODY + 1, channel_timeout=30, expose_tracebacks=False)
