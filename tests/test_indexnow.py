import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

spec = importlib.util.spec_from_file_location('idx', Path(__file__).resolve().parents[1]/'scripts/indexnow.py')
idx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(idx)


class IndexNowTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.state = self.root / 'state.json'
        (self.root / idx.KEY_PATH).write_text(idx.KEY)
        self.publish({'':'1','tr/':'1','gone/':'1'})

    def publish(self, items):
        rows = []
        for relative, rev in items.items():
            if idx.public_url(idx.ORIGIN+relative) and (self.root/relative).resolve().is_relative_to(self.root.resolve()):
                (self.root/relative).mkdir(exist_ok=True, parents=True)
                (self.root/relative/'index.html').write_text('page')
            rows.append(f'<url><loc>{idx.ORIGIN}{relative}</loc><lastmod>{rev}</lastmod></url>')
        (self.root/'sitemap.xml').write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(rows) + '</urlset>')

    @patch.object(idx, 'send', return_value=202)
    def test_changes(self, send):
        self.assertEqual(idx.sync(self.root,self.state),0)
        send.assert_not_called()
        self.publish({'':'1','tr/':'2','ja/':'1'})
        self.assertEqual(idx.sync(self.root,self.state),3)
        send.assert_called_once_with([idx.ORIGIN + url for url in ['gone/','ja/','tr/']])
        self.assertEqual(idx.sync(self.root,self.state),0)
        self.assertEqual(json.loads(self.state.read_text())['last_response'],202)

    @patch.object(idx, 'send', side_effect=HTTPError('https://example.com',429,'limit',{},None))
    def test_retry(self, send):
        idx.sync(self.root,self.state)
        self.publish({'':'1','tr/':'2','gone/':'1'})
        with self.assertRaises(HTTPError):
            idx.sync(self.root,self.state)
        self.assertEqual(idx.sync(self.root,self.state),0)
        send.assert_called_once()
        with patch.object(idx.time,'time',return_value=9999999999), patch.object(idx,'send',return_value=200):
            self.assertEqual(idx.sync(self.root,self.state),1)

    def test_private_and_foreign_urls(self):
        for path in ['admin/','api/session/','tr/?utm_source=ig','/','../','https://other.example/']:
            self.publish({'':'1',path:'1'})
            with self.assertRaises(ValueError):
                idx.sync(self.root,self.state)
        self.assertFalse(idx.public_url('https://another.example/'))


if __name__ == '__main__':
    unittest.main()
