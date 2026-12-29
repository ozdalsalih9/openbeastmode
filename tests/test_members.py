"""Run with python -m unittest discover -s tests -p test_members.py."""
from contextlib import closing
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
import json
import secrets

from members import Arena, Members, SITE, MAX_BODY, challenge_totals, validate_trial, Failure


class Accounts(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.api = Members(Path(temp.name) / "test.db", secrets.token_bytes(32))
        self.credentials = {"name": "lifter", "password": secrets.token_hex(15)}
        self.record = {"format": "openbeastmode.training", "version": 1, "date": "2026-12-01",
                       "state": {"p": {"goal": "private-canary"}, "archive": [],
                                 "workoutIds": [], "step": 0}}

    def call(self, action, fields, cookie="", status=200, **env):
        payload = json.dumps(fields).encode()
        headers = {}
        def start(code, items):
            self.assertEqual(int(code.split()[0]), status)
            headers.update(items)
        data = b"".join(self.api({"REQUEST_METHOD": "POST", "PATH_INFO": "/api/account/"+action,
                                  "HTTP_ORIGIN": SITE, "HTTP_X_OBM": "1", "HTTP_COOKIE": cookie,
                                  "CONTENT_TYPE": "application/json", "CONTENT_LENGTH": str(len(payload)),
                                  "wsgi.input": BytesIO(payload), **env}, start))
        self.assertIn("no-store", headers["Cache-Control"])
        value = headers.get("Set-Cookie", "")
        if value:
            for attr in ["__Host-obm=", "Path=/", "HttpOnly", "SameSite=Strict", "Secure"]:
                self.assertIn(attr, value)
        return json.loads(data), value.partition(";")[0]

    def register(self):
        return self.call("register", {**self.credentials, "snapshot": self.record})

    def test_transfer_and_conflict(self):
        user, first = self.register()
        self.assertEqual(user["snapshot"], self.record)
        self.call("register", {**self.credentials, "snapshot": None}, status=409)
        peer, other = self.call("login", self.credentials)
        self.assertNotEqual(first, other)
        self.assertNotIn("code", peer)
        self.assertEqual(peer["snapshot"], self.record)
        session = {"id": user["id"], "rev": user["rev"]}
        self.assertNotIn("snapshot", self.call("session", session, other)[0])
        with closing(self.api.connect()) as db:
            row = db.execute("SELECT * FROM accounts").fetchone()
            self.assertNotIn(b"private-canary", row["snapshot"])
            self.assertNotEqual(user["code"].encode(), row["recovery"])
            self.assertNotEqual(self.credentials["password"].encode(), row["verifier"])
        self.call("sync", {**session, "snapshot": None}, first)
        self.call("sync", {**session, "snapshot": self.record}, other, 409)
        self.assertIsNone(self.call("session", session, other)[0]["snapshot"])
        self.call("session", {"id": "wrong"}, other, 401)
        self.call("logout", session, other)
        self.call("session", session, other, 401)
        self.call("session", session, first)

    def test_reset_rotate_delete(self):
        user, cookie = self.register()
        session = {"id": user["id"], "rev": 1}
        reset = {"name": user["name"], "password": secrets.token_hex(12), "code": user["code"]}
        changed, new = self.call("recover", reset)
        self.assertNotEqual(changed["code"], user["code"])
        self.call("recover", reset, status=401)
        self.call("session", session, cookie, 401)
        self.call("login", self.credentials, status=401)
        new_pass = secrets.token_hex(12)
        _, final = self.call("password", {**session, "current": reset["password"],
                                         "password": new_pass}, new)
        self.call("session", session, new, 401)
        deletion = {**session, "current": new_pass, "confirm": user["name"]}
        self.call("delete", {**deletion, "rev": 2}, final, 409)
        self.call("delete", deletion, final)
        self.call("session", session, final, 401)
        with closing(self.api.connect()) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM accounts").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT count(*) FROM sessions").fetchone()[0], 0)

    def test_password_boundary(self):
        fields = {**self.credentials, "snapshot": None}
        self.call("register", {**fields, "password": "a" * 9}, status=400)
        self.call("register", {**fields, "password": "a" * 10})

    def test_request_limits(self):
        for headers in ({"HTTP_ORIGIN": "https://example.org"}, {"HTTP_X_OBM": ""},
                        {"HTTP_SEC_FETCH_SITE": "cross-site"}):
            self.call("register", {}, status=403, **headers)
        self.call("register", {}, status=405, REQUEST_METHOD="GET")
        self.call("register", {}, status=413, CONTENT_LENGTH=str(MAX_BODY + 1))
        self.call("register", {**self.credentials, "password": "weak"}, status=400)
        self.call("register", {**self.credentials, "snapshot": {}}, status=400)
        for _ in range(10):
            self.call("recover", self.credentials, status=401)
        self.call("recover", self.credentials, status=429)

    def test_single_day_push_challenge(self):
        def trial(day, reps, kind="push"):
            return dict(code="push", at=1797724800000, date=day, level=1, unit="kg",
                        elapsed=300, light=False, moves=[dict(id=kind, sets=[
                            dict(reps=n, load=None, effort="steady") for n in reps])])
        a,b="2026-12-20","2026-12-21"
        rows=[trial(a,[20]*3),trial(b,[10]*4),trial(b,[60],"knees")]
        self.assertEqual(challenge_totals(rows)["push"],60)
        self.assertEqual(challenge_totals(rows+[trial(b,[60],"pause")])["push"],100)
        validate_trial(trial(a,[5]*20))
        with self.assertRaises(Failure):
            validate_trial(trial(a,[5]*21))
        with self.assertRaises(Failure):
            validate_trial(dict(trial(a,[10]*6),code="core"))

    def test_duels_and_public_scores(self):
        from unittest.mock import patch
        import time
        a,sa=self.register()
        b,sb=self.call("register",dict(self.credentials,name="runner",snapshot=None))
        c,sc=self.call("register",dict(self.credentials,name="third",snapshot=None))
        def social(person,cookie,op,expected=200,**args):
            return self.call("social",dict(args,op=op,id=person["id"]),cookie,expected)[0]
        def host(*args,**kw):
            return social(a,sa,*args,**kw)
        def guest(*args,**kw):
            return social(b,sb,*args,**kw)
        def board():
            return self.call("social",{"op":"board"})[0]
        self.call("social",{"op":"create","code":"core"},status=401)
        host("create",400,code="wrong")
        first=host("create",code="push")["pairs"][0]
        invite=first["invite"]
        same=host("create",code="push")
        self.assertEqual(same["left"],2)
        self.assertEqual(same["pairs"][0]["invite"],invite)
        self.assertEqual(host("accept",invite=invite)["offer"],"closed")
        self.assertEqual(guest("list",invite=invite)["offer"]["code"],"push")
        self.assertFalse(guest("list")["pairs"])
        joined=guest("accept",invite=invite)["pairs"][0]
        self.assertEqual(joined["peer"],0)
        self.assertIsNone(joined["invite"])
        pulse=dict(ref=first["ref"],code="push",sets=2,total=6,status="work")
        social(c,sc,"pulse",404,**pulse)
        host("pulse",400,**dict(pulse,sets=7))
        host("pulse",404,**dict(pulse,code="core"))
        self.assertIsNone(host("pulse",**pulse)["peer"])
        self.assertEqual(guest("list")["pairs"][0]["live"],dict(sets=2,total=6,status="work"))
        self.assertEqual(guest("pulse",**dict(pulse,status="rest"))["peer"]["sets"],2)
        self.assertEqual(host("pulse",**dict(pulse,sets=3))["peer"]["status"],"rest")
        host("pulse",**dict(pulse,status="exit"))
        self.assertIsNone(guest("list")["pairs"][0]["live"])
        with patch("members.time.monotonic",return_value=time.monotonic()+16):
            self.assertIsNone(host("list")["pairs"][0]["live"])
        self.assertEqual(social(c,sc,"accept",invite=invite)["offer"],"closed")
        self.assertFalse(social(c,sc,"leave",ref=first["ref"])["pairs"])
        self.assertEqual(host("list")["pairs"][0]["peer"],0)
        trial=dict(code="push",at=1797724800000,date="2026-12-20",level=1,unit="kg",
                   elapsed=300,light=False,moves=[dict(id="push",sets=[dict(reps=34,load=None,effort="steady")])])
        def sync(user,cookie,change):
            self.call("collection",{"id":user["id"],"changes":[change]},cookie)
        sync(a,sa,{"trials":[trial,dict(trial,code="core",at=trial["at"]-1)]})
        self.assertFalse(board()["top"])
        view=guest("list")
        self.assertEqual(view["pairs"][0]["peer"],34)
        self.assertNotIn(a["id"],json.dumps(view))
        self.assertNotIn("lifter",json.dumps(view))
        self.assertEqual(host("publish",points=400)["mine"]["points"],42)
        guest("publish")
        self.assertEqual(guest("board")["mine"]["rank"],2)
        sync(b,sb,{"trials":[dict(trial,moves=[dict(id="push",sets=[dict(reps=110,load=None,effort="easy")])])]})
        self.assertEqual(host("list")["pairs"][0]["peer"],100)
        self.assertEqual(board()["top"][0]["badges"],1)
        self.assertIsNone(board()["mine"])
        self.assertNotIn("runner",json.dumps(board()))
        sync(b,sb,{"drop":[trial["at"]]})
        sync(a,sa,{"drop":[trial["at"],trial["at"]-1]})
        self.assertEqual([r["rank"] for r in board()["top"]],[1,1])
        self.assertEqual(guest("list")["pairs"][0]["peer"],0)
        guest("hide")
        self.assertEqual(len(board()["top"]),1)
        guest("leave",ref=first["ref"])
        guest("pulse",404,**pulse)
        self.assertFalse(host("list")["pairs"])
        pending=host("create",code="zero")["pairs"][0]
        host("leave",ref=pending["ref"])
        self.assertEqual(guest("accept",invite=pending["invite"])["offer"],"closed")
        late=host("create",code="core")["pairs"][0]
        with patch("members.time.time",return_value=time.time()+604801):
            self.assertEqual(guest("accept",invite=late["invite"])["offer"],"closed")
        host("create",429,code="push")
        with patch("members.time.time",return_value=time.time()+86401):
            guest("accept",invite=host("create",code="push")["pairs"][0]["invite"])
        self.call("delete",dict(id=a["id"],rev=1,confirm=a["name"],current=self.credentials["password"]),sa)
        self.assertFalse(guest("list")["pairs"])
        self.assertFalse(board()["top"])

    def test_challenge_round_trip(self):
        user, first=self.register()
        _, second=self.call("login",self.credentials)
        base={"id":user["id"]}
        trial=dict(code="push", capacity=30, at=1797724800000, date="2026-12-20", level=1, unit="kg",
                   elapsed=490,light=False,moves=[dict(id="push",sets=[dict(reps=8,load=None,effort="steady")])])
        def apply(change, status=200):
            return self.call("collection",dict(base,changes=[change]),first,status)[0]
        apply({"trials":[trial]})
        self.assertEqual(apply({"trials":[trial]})["trials"],[trial])
        self.assertEqual(apply({"stars":{"wall":True}})["trials"],[trial])
        for bad in [dict(trial,code="<test>"),dict(trial,capacity=-1),dict(trial,level=4),dict(trial,moves=[]),
                    dict(trial,moves=trial["moves"]*2),dict(trial,extra=1)]:
            apply({"trials":[bad]},400)
        self.assertEqual(self.call("collection",base,second)[0]["trials"],[trial])
        self.assertEqual(apply({"drop":[trial["at"]]})["trials"],[])
        self.assertEqual(self.call("session",base,second)[0]["snapshot"],self.record)

    def test_collections_without_plan(self):
        user, first = self.call("register", {**self.credentials, "snapshot": None})
        _, peer = self.call("login", self.credentials)
        base = {"id": user["id"]}
        run = dict(ids=["push"], rounds=1, work=30, rest=15, active=30,
                   date="2026-12-20", at=1797724800000, counts=[1], skipped=0)
        change = dict(stars={"push": True}, add=[run])
        def apply(cookie, op, status=200):
            return self.call("collection", dict(base, changes=[op]), cookie, status)[0]
        self.call("collection", base, status=401)
        self.call("collection", {"id": "wrong"}, peer, 401)
        self.assertEqual(apply(first, change)["runs"], [run])
        apply(peer, {"stars":{"wall":True}})
        self.assertEqual(apply(first, change)["stars"], ["push","wall"])
        self.assertEqual(self.call("collection", base, peer)[0]["runs"], [run])
        for invalid in [dict(run,active=-1), dict(run,counts=[0]),dict(run,date="2026-02-30"),
                        dict(run,ids=["<img>"]),dict(run,ids=["push","push"])]:
            apply(first, {"stars":{"push":False}, "add":[invalid]}, 400)
        self.assertEqual(self.call("collection", base, peer)[0]["stars"], ["push","wall"])
        with closing(self.api.connect()) as db:
            self.assertNotIn(b"push", db.execute("SELECT data FROM collections").fetchone()[0])
        result=apply(peer, {"stars":{"push":False},"remove":[run["at"]]})
        self.assertEqual(result["runs"], [])
        self.assertEqual(result["stars"], ["wall"])
        self.assertNotIn("stars",self.call("collection", dict(base,rev=result["rev"]), first)[0])
        self.assertIsNone(self.call("session", base, first)[0]["snapshot"])
        self.call("delete", dict(base, rev=1, current=self.credentials["password"], confirm=user["name"]), first)
        with closing(self.api.connect()) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM collections").fetchone()[0],0)

    def test_private_race_and_shared_quota(self):
        from unittest.mock import patch
        a, cookie = self.register()
        b, guest = self.call("register",dict(self.credentials,name="friend",snapshot=None))
        c, third = self.call("register",dict(self.credentials,name="outsider",snapshot=None))

        def act(user, op, status=200, **params):
            who, auth = [(a,cookie),(b,guest),(c,third)][user]
            return self.call("race",dict(params,id=who["id"],op=op),auth,status)[0]
        setup = dict(move="push",target=30,camera=True)
        act(0,"create",400,**dict(setup,camera=False))
        act(0,"create",400,move="push",target=30)
        act(0,"find",400,move="push",camera=False,request="3"*32)
        act(0,"create",400,**dict(setup,target=1))
        act(0,"create",400,**dict(setup,target=5))
        act(0,"create",400,**dict(setup,move="pullup",target=5))
        act(0,"find",400,move="pullup",camera=True,request="e"*32)
        act(0,"create",400,**dict(setup,move="squat",target=5))
        act(0,"create",400,**dict(setup,move="situp",target=5))
        act(0,"create",400,**dict(setup,camera=1))
        act(0,"create",400,**dict(setup,move="walk"))
        offer=act(0,"create",**setup)["race"]
        self.assertEqual(act(0,"create",**setup)["race"],offer)
        self.assertEqual(act(0,"list")["left"],2)
        link, ref = offer["link"], offer["ref"]
        self.assertNotIn("host",offer)
        self.assertIsNone(act(1,"preview",link=link)["race"]["link"])
        act(0,"accept",409,link=link)
        act(0,"ready",400,ref=ref,ready=True)
        act(1,"accept",link=link)
        act(2,"accept",404,link=link)
        act(2,"poll",404,ref=ref)
        act(2,"stop",404,ref=ref)
        self.assertIsNone(act(0,"poll",ref=ref)["race"]["link"])
        self.assertEqual(act(0,"poll",ref=ref,score=10)["race"]["me"],0)
        t=act(0,"ready",ref=ref,ready=True)["now"]/1000
        with patch("members.time.time",return_value=t+12):
            self.assertFalse(act(1,"ready",ref=ref,ready=True)["race"]["start"])
            self.assertTrue(act(0,"ready",ref=ref,ready=True)["race"]["start"])
            self.assertEqual(act(0,"poll",ref=ref,score=30)["race"]["me"],0)
        with patch("members.time.time",return_value=t+23):
            self.assertEqual(act(0,"poll",ref=ref,score=30)["race"]["me"],0)
            self.assertTrue(act(0,"poll",ref=ref,score=4)["rejected"])
            self.assertEqual(act(1,"poll",ref=ref)["race"]["other"],0)
        with patch("members.time.time",return_value=t+60):
            self.assertTrue(act(1,"poll",ref=ref,score=30)["rejected"])
            self.assertEqual(act(0,"poll",ref=ref)["race"]["result"],"")
            self.assertEqual(act(0,"stop",ref=ref)["race"]["result"],"stop")
        self.call("social",dict(id=a["id"],op="create",code="core"),cookie)
        act(0,"create",**dict(setup,move="squat",target=15))
        self.assertEqual(act(0,"create",429,**dict(setup,move="situp"))["error"],"daily")
        with patch("members.time.time",return_value=t+86410):
            self.assertEqual(act(0,"list")["left"],3)
        with patch("members.time.time",return_value=t+604900):
            self.assertEqual(act(0,"list")["races"],[])

    def test_pending_manual_invite_requires_camera_after_upgrade(self):
        player,cookie=self.register()
        def act(op,**args):
            return self.call("race",dict(id=player["id"],op=op,**args),cookie)[0]
        offer=act("create",move="push",target=10,camera=True)["race"]
        old=act("create",move="situp",target=15,camera=True)["race"]
        with closing(self.api.connect()) as db:
            db.execute("UPDATE races SET camera=0,host_ready=9999999999999")
            db.execute("UPDATE races SET start=1,result='host',target=5,host_score=5 WHERE ref=?",(old["ref"],))
            db.commit()
        Members(self.api.filename,secrets.token_bytes(32))
        after=act("list")
        self.assertEqual(after["races"],[offer])
        self.assertEqual(after["left"],1)
        self.assertEqual(after["recent"][0]["me"],5)
        self.assertFalse(after["recent"][0]["camera"])
        self.assertTrue(act("preview",link=offer["link"])["race"]["camera"])

    def test_camera_scores_are_bound_to_live_cycles(self):
        from unittest.mock import patch
        a, ca=self.register()
        b, cb=self.call("register",dict(self.credentials,name="friend",snapshot=None))
        def race(u,op,**kwargs):
            user,auth=[(a,ca),(b,cb)][u]
            return self.call("race",dict(id=user["id"],op=op,**kwargs),auth)[0]
        offer=race(0,"create",move="push",target=10,camera=True)["race"]
        ref=offer["ref"]
        race(1,"accept",link=offer["link"])
        race(0,"ready",ref=ref,ready=True)
        start=race(1,"ready",ref=ref,ready=True)["race"]["start"]
        def poll(u,offset,**body):
            with patch("members.time.time",return_value=(start+offset)/1000):
                return race(u,"poll",ref=ref,**body)
        ticket=poll(0,-1000)["ticket"]
        peer=poll(1,-1000)["ticket"]
        self.assertNotEqual(ticket,peer)
        event=[150,550,970]
        def send(ms,events,key=ticket,base=0):
            return poll(0,ms,events=events,ticket=key,base=base,motion=5)
        self.assertTrue(poll(0,1000,events=[event],ticket=ticket,base=0,motion=4)["rejected"])
        self.assertTrue(send(-1,[event])["rejected"])
        self.assertTrue(poll(0,1000,events=[event],ticket=ticket,base=0)["rejected"])
        self.assertTrue(poll(0,1000,score=1)["rejected"])
        self.assertTrue(send(1000,[event],peer)["rejected"])
        for bad in ([],[event]*4,[[0,100,200]],[[0,920,930]],[[0,350,3500]],
                    [[240,True,820]],[[0,800,760]],[[0,400,950],[300,500,970]]):
            self.assertTrue(send(1100,bad)["rejected"])
        one=send(1200,[event])
        self.assertEqual(one["race"]["me"],1)
        self.assertNotEqual(ticket,one["ticket"])
        self.assertTrue(send(1500,[event])["rejected"])
        self.assertTrue(send(2000,[event],one["ticket"],1)["rejected"])
        self.assertTrue(send(17000,[[16000,16500,16900]],one["ticket"],1)["rejected"])
        fresh=poll(0,17100)["ticket"]
        self.assertTrue(send(17500,[[1500,2500,3000]],fresh,1)["rejected"])
        three=send(19100,[[17200,17600,18000],[18000,18600,19000]],fresh,1)
        self.assertEqual(three["race"]["me"],3)
        self.assertEqual(poll(1,19200)["race"]["other"],3)
        five=send(21100,[[19000,19500,20000],[20000,20500,21000]],three["ticket"],3)
        self.assertEqual(five["race"]["result"],"")
        eight=send(24100,[[21000,21500,22000],[22000,22500,23000],[23000,23500,24000]],five["ticket"],5)
        won=send(26100,[[24000,24500,25000],[25000,25500,26000]],eight["ticket"],8)
        self.assertEqual(won["race"]["result"],"win")
        self.assertEqual(poll(1,26300)["race"]["result"],"loss")

    def test_timed_race_cutoff(self):
        from unittest.mock import patch
        a, ca=self.register()
        b, cb=self.call("register",dict(self.credentials,name="friend",snapshot=None))
        def race(u,op,**kwargs):
            user,auth=[(a,ca),(b,cb)][u]
            return self.call("race",dict(id=user["id"],op=op,**kwargs),auth)[0]["race"]
        for equal in (False,True):
            offer=race(0,"create",move="situp",target=0,camera=True)
            ref=offer["ref"]
            race(1,"accept",link=offer["link"])
            race(0,"ready",ref=ref,ready=True)
            game=race(1,"ready",ref=ref,ready=True)
            self.assertEqual(game["end"]-game["start"],60000)
            end=game["end"]/1000
            with closing(self.api.connect()) as db:
                db.execute("UPDATE races SET host_score=30,guest_score=? WHERE ref=?",(30 if equal else 29,ref))
                db.commit()
            with patch("members.time.time",return_value=end+.1):
                final=race(1,"poll",ref=ref,score=50)
                self.assertEqual(final["result"],"tie" if equal else "loss")
                self.assertEqual(final["me"],30 if equal else 29)
                self.assertEqual(race(0,"poll",ref=ref)["result"],"tie" if equal else "win")

    def arena_game(self,draw=60):
        from unittest.mock import patch
        from time import time
        if draw is not None:
            picker=patch("members.secrets.choice",return_value=draw)
            picker.start()
            self.addCleanup(picker.stop)
        now=int(time())*1000
        clients=[self.register(),self.call("register",dict(self.credentials,name="peer",snapshot=None)),
                 self.call("register",dict(self.credentials,name="third",snapshot=None))]
        def play(i,ms,op,**kwargs):
            u,auth=clients[i]
            if op in ("find","cancel","seek"):
                kwargs.setdefault("request",str(i)*32)
                if op=="find":
                    kwargs.setdefault("move","push")
            with patch("members.time.time",return_value=(now+ms)/1000):
                return self.call("race",dict(id=u["id"],op=op,**kwargs),auth)[0]
        return play,clients

    def test_ranked_queue(self):
        play,clients=self.arena_game()
        a=play(0,0,"find")
        self.assertEqual(a["queue"]["rating"],1000)
        self.assertEqual(play(0,100,"find")["queue"],a["queue"])
        self.assertIn("queue",play(1,200,"find",move="situp"))
        self.assertIsNone(play(0,300,"cancel")["queue"])
        self.assertIn("queue",play(2,400,"find"))
        self.assertIsNone(play(0,500,"seek")["queue"])
        self.assertIsNone(play(2,10000,"seek")["queue"])
        self.assertIn("queue",play(0,10000,"find"))
        game=play(1,11000,"find")["race"]
        self.assertEqual((game["target"],game["camera"],game["paired"],game["link"]),(0,True,True,None))
        ref=game["ref"]
        for index in (0,1):
            response=play(index,11500,"seek")
            self.assertEqual(response["race"]["ref"],ref)
            self.assertEqual(response["left"],3)
            self.assertFalse(any(person["id"] in json.dumps(response) for person,_ in clients))
        self.assertIn("queue",play(2,12000,"find"))
        self.assertEqual(play(0,15000,"find",move="situp")["race"]["ref"],ref)
        self.assertEqual(play(0,72000,"poll",ref=ref)["race"]["result"],"stop")
        self.assertEqual(play(1,73000,"list")["ratings"],{})
        play(0,74000,"find")
        ref=play(1,75000,"find")["race"]["ref"]
        play(0,75500,"cancel")
        self.assertEqual(play(1,76000,"poll",ref=ref)["race"]["result"],"stop")

    def test_squat_motion_receipt(self):
        play,clients=self.arena_game()
        play(0,0,"find",move="squat")
        race=play(1,1000,"find",move="squat")["race"]
        ref=race["ref"]
        self.assertEqual(race["move"],"squat")
        play(0,2000,"ready",ready=True,ref=ref)
        play(1,3000,"ready",ready=True,ref=ref)
        ticket=play(0,11000,"poll",ref=ref)["ticket"]
        event=dict(ref=ref,ticket=ticket,events=[[100,500,1100]],base=0)
        self.assertTrue(play(0,12200,"poll",motion=5,**event)["rejected"])
        self.assertEqual(play(0,12300,"poll",motion=6,**event)["race"]["me"],1)
        self.assertEqual(play(1,12400,"poll",ref=ref)["race"]["other"],1)

    def test_ratings_and_timeout(self):
        play,clients=self.arena_game()
        play(0,0,"find")
        ref=play(1,1000,"find")["race"]["ref"]
        play(0,2000,"ready",ready=True,ref=ref)
        start=play(1,3000,"ready",ready=True,ref=ref)["race"]
        self.assertEqual(start["ranked"]["deadline"],start["end"])
        ticket=play(0,11000,"poll",ref=ref)["ticket"]
        bad=play(0,12200,"poll",ref=ref,score=10)
        self.assertTrue(bad["rejected"])
        play(0,12300,"poll",ref=ref,ticket=ticket,events=[[100,500,1100]],base=0,motion=5)
        self.assertEqual(play(1,13000,"poll",ref=ref)["race"]["other"],1)
        for i in (1,0,1,0):
            result=play(i,72000,"poll",ref=ref)["race"]
            self.assertEqual(result["result"],"loss" if i else "win")
            self.assertEqual(result["ranked"]["change"],-12 if i else 12)
        self.assertEqual(play(0,73000,"list")["ratings"]["push"],
                         dict(rating=1012,played=1,wins=1,move="push"))
        self.assertEqual(play(1,73000,"list")["ratings"]["push"]["rating"],988)
        self.assertEqual(play(0,74000,"find",move="squat")["queue"]["rating"],1000)
        second=play(1,74500,"find",move="squat")["race"]["ref"]
        play(1,74600,"ready",ref=second,ready=True)
        play(0,74700,"ready",ref=second,ready=True)
        self.assertEqual(play(0,75500,"stop",ref=second)["race"]["result"],"stop")
        self.assertNotIn("squat",play(1,76000,"list")["ratings"])
        play(0,77000,"find")
        third=play(1,78000,"find")["race"]["ref"]
        play(1,79000,"ready",ref=third,ready=True)
        play(0,80000,"ready",ref=third,ready=True)
        key=play(1,88000,"poll",ref=third)["ticket"]
        play(1,89400,"poll",ref=third,ticket=key,events=[[100,500,1100]],base=0,motion=5)
        lost=play(0,89500,"stop",ref=third)["race"]
        self.assertEqual(lost["result"],"loss")
        self.assertTrue(lost["ranked"]["forfeited"])
        self.assertEqual(play(1,90000,"list")["ratings"]["push"]["played"],2)

    def test_widen_and_expire(self):
        play,clients=self.arena_game()
        with closing(self.api.connect()) as db,db:
            db.execute("INSERT INTO arena_ratings(account,move,rating) VALUES(?,?,?)",
                       (clients[1][0]["id"],"push",1400))
        play(0,0,"find")
        self.assertIn("queue",play(1,1000,"find"))
        for i in (0,1):
            self.assertIn("queue",play(i,6000,"seek"))
        game=play(0,10100,"seek")["race"]
        self.assertEqual(game["ranked"]["peer"],1400)
        self.assertFalse(game["ranked"]["bot"])
        play(2,12000,"find")
        self.assertIsNone(play(2,22000,"seek")["queue"])

    def test_bot_deadline_and_scores(self):
        play,clients=self.arena_game()
        def wait(i,offset):
            first=play(i,offset,"find")
            self.assertEqual(first["queue"]["until"]-first["now"],15000)
            for step in (7000,14000,14999):
                self.assertIn("queue",play(i,offset+step,"seek"))
        wait(0,0)
        r=play(0,15000,"seek")["race"]
        self.assertTrue(r["ranked"]["bot"] and r["paired"] and r["otherReady"])
        self.assertIsNone(r["link"])
        self.assertNotIn("ticks",r)
        ref=r["ref"]
        self.assertEqual(play(0,15100,"find")["race"]["ref"],ref)
        self.assertIn("queue",play(1,15500,"find"))
        match=play(0,16000,"ready",ref=ref,ready=True)["race"]
        self.assertTrue(match["start"])
        for ms in (18000,23999,24000):
            self.assertEqual(play(0,ms,"poll",ref=ref)["race"]["other"],0)
        mid=play(0,54000,"poll",ref=ref)["race"]["other"]
        self.assertGreater(mid,0)
        self.assertEqual(play(0,54000,"poll",ref=ref)["race"]["other"],mid)
        done=play(0,85000,"poll",ref=ref)["race"]
        self.assertGreater(done["other"],mid)
        self.assertEqual(done["ranked"]["change"],-6)
        self.assertEqual(done["result"],"loss")
        self.assertEqual(play(0,90000,"poll",ref=ref)["race"],done)
        user=play(0,91000,"list")
        self.assertEqual(user["ratings"]["push"]["rating"],994)
        self.assertEqual(user["left"],3)
        self.assertTrue(user["recent"][0]["ranked"]["bot"])
        with closing(self.api.connect()) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM accounts").fetchone()[0],3)
            self.assertEqual(db.execute("SELECT count(*) FROM arena_ratings").fetchone()[0],1)
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())

    def test_bot_priority_cancel_and_stop(self):
        play,clients=self.arena_game()
        play(0,0,"find")
        play(0,7000,"seek")
        game=play(1,14999,"find")["race"]
        self.assertFalse(game["ranked"]["bot"])
        self.assertEqual(play(0,15020,"seek")["race"]["ref"],game["ref"])
        play(0,15100,"stop",ref=game["ref"])
        play(2,16000,"find")
        play(2,23000,"seek")
        play(2,30000,"cancel")
        self.assertIsNone(play(2,31000,"seek")["queue"])
        play(0,33000,"find")
        play(0,41000,"seek")
        self.assertIn("queue",play(1,48001,"find"))
        game=play(0,48003,"seek")["race"]
        self.assertTrue(game["ranked"]["bot"])
        ref=game["ref"]
        play(0,49000,"ready",ref=ref,ready=True)
        stopped=play(0,78000,"stop",ref=ref)["race"]
        self.assertTrue(stopped["ranked"]["forfeited"])
        self.assertEqual(play(0,150000,"poll",ref=ref)["race"]["other"],stopped["other"])

    def test_bot_win_and_draw(self):
        play,clients=self.arena_game()
        for offset,extra in [(0,1),(90000,0)]:
            play(0,offset,"find",move="squat")
            play(0,offset+7500,"seek")
            r=play(0,offset+15000,"seek")["race"]
            ref=r["ref"]
            self.assertEqual(r["ranked"]["peer"],1000 if extra else 1006)
            play(0,offset+16000,"ready",ref=ref,ready=True)
            # Seed the validated rep count to isolate end-of-match accounting.
            with closing(self.api.connect()) as db:
                ticks=db.execute("SELECT ticks FROM arena_bots WHERE ref=?",(ref,)).fetchone()[0]
                db.execute("UPDATE races SET host_score=? WHERE ref=?",(len(json.loads(ticks))+extra,ref))
                db.commit()
            done=play(0,offset+85000,"poll",ref=ref)["race"]
            self.assertEqual(done["result"],"win" if extra else "tie")
            self.assertEqual(done["ranked"]["change"],6*extra)
        stats=play(0,176000,"list")["ratings"]
        self.assertEqual(set(stats),{"squat"})
        self.assertEqual((stats["squat"]["rating"],stats["squat"]["wins"],stats["squat"]["played"]),(1006,1,2))

    def test_push_shared_pool(self):
        from unittest.mock import patch
        play,_=self.arena_game(draw=None)
        with patch("members.secrets.choice",side_effect=[0,90]) as pick:
            play(0,0,"find",seconds=30)
            play(0,100,"seek")
            self.assertFalse(pick.called)
            match=play(1,200,"find",target=100)["race"]
            self.assertEqual(match["target"],10)
            self.assertFalse(match["start"])
            self.assertTrue(match["camera"])
            other=play(0,300,"seek")["race"]
            self.assertEqual((other["ref"],other["target"]),(match["ref"],10))
            self.assertEqual(play(0,400,"find",seconds=90)["race"]["target"],10)
            play(2,500,"find",target=5)
            play(2,8000,"seek")
            bot=play(2,15500,"seek")["race"]
            self.assertTrue(bot["ranked"]["bot"])
            self.assertEqual((bot["target"],bot["seconds"]),(0,90))
            self.assertEqual(play(2,16000,"seek")["race"]["seconds"],90)
            self.assertEqual(pick.call_count,2)

    def test_push_rating_targets(self):
        for floor,reps in [(0,10),(1000,10),(1050,15),(1100,20),(1200,30),
                           (1300,40),(1400,50),(1500,75),(1600,100),(2500,100)]:
            self.assertEqual(Arena.tier("push",floor)["target"],reps)
            if floor not in (0,1000,2500):
                self.assertEqual(Arena.tier("push",floor-1)["nextTarget"],reps)
        play,clients=self.arena_game(draw=0)
        with closing(self.api.connect()) as db:
            for (user,_),rating in zip(clients,[1080,1400,1200]):
                db.execute("INSERT INTO arena_ratings(account,move,rating) VALUES(?,?,?)",(user["id"],"push",rating))
            db.commit()
        self.assertEqual(play(0,0,"list")["pushTier"],dict(target=15,nextRating=1100,nextTarget=20))
        play(0,100,"find")
        play(0,8000,"seek")
        paired=play(1,10200,"find",target=100)["race"]
        self.assertEqual(paired["target"],15)
        self.assertEqual(play(0,10400,"seek")["race"]["target"],15)
        play(2,11000,"find")
        play(2,18500,"seek")
        bot=play(2,26000,"seek")["race"]
        self.assertEqual(bot["target"],30)
        self.assertTrue(bot["ranked"]["bot"])
        self.assertEqual(play(2,26500,"create",move="push",target=15,camera=True)["race"]["target"],15)

    def test_other_tiers(self):
        for move,targets in [("squat",[15,20,25,30,40,50,75,100]),("situp",[15,20,25,35,45,60,80,100])]:
            for i,floor in enumerate([1000,1050,1100,1200,1300,1400,1500,1600]):
                self.assertEqual(Arena.tier(move,floor)["target"],targets[i])
                if i:
                    self.assertEqual(Arena.tier(move,floor-1),
                                     dict(target=targets[i-1],nextRating=floor,nextTarget=targets[i]))
            self.assertIsNone(Arena.tier(move,2000)["nextRating"])
        play,clients=self.arena_game(draw=0)
        with closing(self.api.connect()) as db:
            for move,rating in [("situp",1200),("squat",1400)]:
                for (user,_),score in zip(clients,[rating,1500,1050]):
                    db.execute("INSERT INTO arena_ratings(account,move,rating) VALUES(?,?,?)",(user["id"],move,score))
            db.commit()
        tiers=play(0,0,"list")["tiers"]
        self.assertEqual([tiers[m]["target"] for m in ("push","squat","situp")],[10,50,35])
        for t,move,target,bot_target in [(0,"squat",50,20),(30000,"situp",35,20)]:
            play(0,t,"find",move=move,seconds=30)
            play(0,t+6500,"seek")
            a=play(1,t+7000,"find",move=move,target=100)["race"]
            b=play(0,t+7100,"seek")["race"]
            self.assertEqual((a["ref"],a["target"],b["target"]),(b["ref"],target,target))
            play(0,t+7200,"stop",ref=a["ref"])
            play(2,t+7500,"find",move=move)
            play(2,t+15000,"seek")
            bot=play(2,t+22500,"seek")["race"]
            self.assertTrue(bot["ranked"]["bot"])
            self.assertEqual(bot["target"],bot_target)
            play(2,t+23000,"stop",ref=bot["ref"])

    def test_modes(self):
        from unittest.mock import patch
        play,_=self.arena_game(draw=None)
        with patch("members.secrets.choice",return_value=30):
            play(0,0,"find",move="situp",seconds=30)
            ref=play(1,100,"find",move="situp",seconds=90)["race"]["ref"]
        play(0,300,"ready",ready=True,ref=ref)
        r=play(1,400,"ready",ready=True,ref=ref)["race"]
        self.assertEqual(r["end"]-r["start"],30000)
        self.assertEqual(play(0,38400,"poll",ref=ref)["race"]["result"],"tie")
        for i,mode in enumerate([90,0,0]):
            t=50000+i*130000
            play(0,t,"find",move="situp")
            play(0,t+7500,"seek")
            with patch("members.secrets.choice",return_value=mode):
                ref=play(0,t+15000,"seek")["race"]["ref"]
            r=play(0,t+15500,"ready",ref=ref,ready=True)["race"]
            if mode>0:
                self.assertEqual(r["end"]-r["start"],90000)
                self.assertEqual(play(0,t+90000,"poll",ref=ref)["race"]["result"],"")
            elif i==2:
                with closing(self.api.connect()) as db:
                    db.execute("UPDATE races SET host_score=14 WHERE ref=?",(ref,))
                    db.commit()
                key=play(0,t+33300,"poll",ref=ref)["ticket"]
                win=play(0,t+34500,"poll",ref=ref,ticket=key,motion=5,base=14,events=[[10000,10500,10900]])["race"]
                self.assertEqual(win["result"],"win")
                self.assertEqual(win["ranked"]["change"],6)
                continue
            done=play(0,t+114000,"poll",ref=ref)["race"]
            self.assertEqual(done["result"],"loss")
            if not mode:self.assertEqual(done["other"],15)
        for duration in (30,90):
            r=play(1,500000+duration,"create",target=0,seconds=duration,camera=True,move="push")["race"]
            self.assertEqual(r["seconds"],duration)

    def test_bot_progression(self):
        for move in ("push","squat","situp"):
            plans=[Arena.bot_plan(move,rating) for rating in (700,1000,1300)]
            self.assertLess(len(plans[0]),len(plans[1]))
            self.assertLess(len(plans[1]),len(plans[2]))
            for plan in plans:
                self.assertEqual(sorted(set(plan)),plan)
                self.assertTrue(0<plan[0]<plan[-1]<60000)
        self.assertGreater(len(Arena.bot_plan("squat",1000)),len(Arena.bot_plan("push",1000)))
