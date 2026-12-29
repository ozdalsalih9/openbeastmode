"""Publish only changes to the public sitemap through the shared IndexNow endpoint."""
import hashlib
import json
import os
import re
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

HOST = 'openbeastmode.com'
ORIGIN = 'https://' + HOST + '/'
ENDPOINT = 'https://api.indexnow.org/indexnow'
ROOT = Path('/srv/openbeastmode')
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
KEY = '6d53f059aabc444197ea4660c0ca8061'  # public site ownership file
KEY_PATH = KEY + '.txt'
LIMIT = 10000


def public_url(url):
    return bool(re.fullmatch(re.escape(ORIGIN) + r'(?:[a-z0-9-]+/)*', url)
                and url[len(ORIGIN):].split('/')[0] not in {'api', 'admin'})


def inventory(data):
    root = ET.fromstring(data)
    if root.tag != NS + 'urlset' or not len(root):
        raise ValueError('Missing sitemap URL set')
    pages = {}
    for row in root:
        url = row.findtext(NS + 'loc', '')
        if row.tag != NS + 'url' or not public_url(url) or url in pages:
            raise ValueError('Invalid, duplicate or non-public page')
        if not row.findtext(NS + 'lastmod'):
            raise ValueError('Expected page revision')
        # Ignore XML indentation. Changes include lastmod and video metadata.
        values = [(node.tag, (node.text or '').strip()) for node in row.iter()]
        pages[url] = hashlib.sha256(json.dumps(values).encode()).hexdigest()
    if ORIGIN not in pages:
        raise ValueError('Incomplete sitemap')
    return pages


def changed(previous, current):
    urls = previous.keys() | current.keys()
    if not all(public_url(url) for url in urls):
        raise ValueError('Unexpected URL in saved inventory')
    return sorted(url for url in urls if previous.get(url) != current.get(url))


def send(urls):
    if not 1 <= len(urls) <= LIMIT or not all(public_url(u) for u in urls):
        raise ValueError('Invalid notification batch')
    data = json.dumps({'host': HOST, 'key': KEY,
                       'urlList': urls}).encode()
    request = Request(ENDPOINT, data, {'Content-Type': 'application/json; charset=utf-8',
                                      'User-Agent': 'OpenBeastMode-IndexNow/1.0'})
    with urlopen(request, timeout=45) as response:
        if response.status not in (200, 202):
            raise RuntimeError('Unexpected IndexNow response')
        return response.status


def save(state, value):
    tmp = state.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')
    os.replace(tmp, state)


def sync(root, state, initial=None):
    sitemap = root / 'sitemap.xml'
    data = sitemap.read_bytes()
    checksum = hashlib.sha256(data).hexdigest()
    if state.exists():
        record = json.loads(state.read_text(encoding='utf-8'))
        if record.get('checksum') == checksum or record.get('retry', 0) > time.time():
            return 0
    elif initial and initial.is_file():
        record = {'pages': inventory(initial.read_bytes())}
    else:
        record = {'pages': inventory(data)}
    current = inventory(data)
    previous = record['pages']
    changes = changed(previous, current)
    if changes:
        if (root / KEY_PATH).read_text(encoding='utf-8').strip() != KEY:
            raise RuntimeError('Missing IndexNow public key')
        for url in changes:
            if url in current and not (root / url[len(ORIGIN):] / 'index.html').is_file():
                raise RuntimeError('Page publication incomplete, deferring notifications')
        # A single endpoint distributes submissions to participating engines.
        for start in range(0, len(changes), LIMIT):
            batch = changes[start:start+LIMIT]
            try:
                status = send(batch)
            except HTTPError as exc:
                print('IndexNow error', exc.code, exc.read(512).decode('utf-8','replace'), flush=True)
                delay = 21600 if exc.code in (400, 403, 422, 429) else 1800
                header = exc.headers.get('Retry-After', '')
                record['retry'] = int(time.time()) + max(delay, int(header) if header.isdigit() else 0)
                save(state, record)
                raise
            print(f'IndexNow HTTP {status}, submitted {len(batch)} page changes')
            for url in batch:
                if url in current:
                    previous[url] = current[url]
                else:
                    previous.pop(url, None)
            record.update(last_response=status, last_count=len(batch), last_sent=int(time.time()))
            record.pop('retry', None)
            save(state, record)
    record.update(checksum=checksum, pages=current)
    save(state, record)
    return len(changes)


if __name__ == '__main__':
    sync(ROOT, Path(os.environ['STATE_DIRECTORY']) / 'state.json',
         Path(__file__).with_name('initial.xml'))
