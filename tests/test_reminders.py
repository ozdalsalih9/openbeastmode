import io
import json
import secrets
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import Mock

from reminders import Reminders, SITE, ROOT, check_slots, endpoint_parts


class ReminderTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.app = Reminders(Path(folder.name) / "reminders.db", secrets.token_bytes(64))
        self.endpoint = "https://fcm.googleapis.com/fcm/send/" + "A"*64
        self.app.send = Mock(return_value=201)

    def change(self, slots):
        self.app.change("save" if slots else "stop", {"endpoint": self.endpoint, "slots": slots}, 100)

    def test_delivery(self):
        self.change([100, 1600])
        self.change([100, 1600])
        with closing(self.app.db()) as db:
            blob, = db.execute("SELECT payload FROM jobs").fetchone()
            self.assertNotIn(self.endpoint.encode(), blob)
        self.assertFalse(self.app.deliver(99))
        self.assertTrue(self.app.deliver(100))
        self.assertFalse(self.app.deliver(101))
        self.app.send.assert_called_once_with(self.endpoint)
        self.change([2500])
        self.assertFalse(self.app.deliver(1600))
        self.change([])
        self.assertFalse(self.app.deliver(2500))

    def test_expiry_and_retry(self):
        self.change([100, 1600, 3100])
        self.assertTrue(self.app.deliver(130))
        self.app.send.assert_not_called()
        self.app.send.side_effect = [503, 410]
        self.assertTrue(self.app.deliver(1600))
        self.assertFalse(self.app.deliver(1601))
        self.assertTrue(self.app.deliver(1603))
        self.assertFalse(self.app.deliver(3100))

    def test_origin_and_validation(self):
        for invalid in ([], [200, 210], [12000, 180], [999999], [1], [True]):
            with self.assertRaises(ValueError):
                check_slots(invalid, 100)
        for invalid in ("https://example.org/"+"a"*50, self.endpoint.replace("https:", "http:")):
            with self.assertRaises(ValueError):
                endpoint_parts(invalid)
        raw = json.dumps({"endpoint": self.endpoint}).encode()
        env = {"PATH_INFO": ROOT+"stop", "REQUEST_METHOD": "POST", "CONTENT_LENGTH": str(len(raw)),
               "CONTENT_TYPE": "application/json", "wsgi.input": io.BytesIO(raw), "HTTP_X_OBM": "1"}
        self.assertEqual(self.app.request(env)[0], 403)
        self.assertEqual(self.app.request(dict(env, HTTP_ORIGIN=SITE)), (200, {"ok": True}))
        self.assertTrue(self.app.authorization("fcm.googleapis.com").endswith(", k="+self.app.public))

    def test_button_is_limited_and_preserves_schedule(self):
        body = {"endpoint": self.endpoint}
        self.assertEqual(self.app.test_push(body)[0], 410)
        self.app.send.assert_not_called()
        self.change([1600])
        self.assertEqual(self.app.test_push(body), (202, {"ok": True}))
        self.assertEqual(self.app.test_push(body)[0], 429)
        self.app.send.assert_called_once_with(self.endpoint, test=True)
        self.assertFalse(self.app.deliver(1599))
        self.assertTrue(self.app.deliver(1600))
        self.app.send.assert_called_with(self.endpoint)
        self.assertEqual(self.app.send.call_count, 2)

    def test_button_cannot_report_delivery_for_expired_subscription(self):
        self.change([1600])
        self.app.send.return_value = 410
        self.assertEqual(self.app.test_push({"endpoint": self.endpoint}), (410, {}))

    def test_cancellation_during_send(self):
        self.change([100, 1600])
        self.app.send.side_effect = lambda _: self.change([]) or 201
        self.app.deliver(100)
        self.assertFalse(self.app.deliver(1600))
