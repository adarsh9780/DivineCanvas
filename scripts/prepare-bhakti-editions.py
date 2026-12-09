"""Build bundled or downloadable prayer editions using the book SQLite schema."""
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
parser.add_argument('--version', type=int, default=1)
parser.add_argument('--release', default='bhakti-v1')
parser.add_argument('--notes', default='Original prayer with Hindi and English meanings.')
args = parser.parse_args()
if args.version < 1:
    parser.error('version must be positive')
args.output.mkdir(parents=True, exist_ok=True)
editions = []
for source in sorted((ROOT / 'src/data').glob('bhakti-*.json')):
    prayer = json.loads(source.read_text())
    if 'passages' not in prayer:
        continue
    book_id, title, passages = prayer['id'], prayer['title'], prayer['passages']
    prefix = f'{book_id}:1'
    asset = f'{book_id}.db'
    path = args.output / asset
    staged = path.with_suffix('.tmp')
    staged.unlink(missing_ok=True)
    try:
        with sqlite3.connect(staged) as db:
            db.execute('CREATE TABLE passages(position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, sa TEXT NOT NULL, en TEXT NOT NULL, hi TEXT NOT NULL)')
            assert passages and all(row[language].strip() for row in passages for language in ('sa', 'en', 'hi')), source
            db.executemany('INSERT INTO passages VALUES (?,?,?,?,?)', (
                (i, f'{prefix}:{i+1}', row['sa'], row['en'], row['hi']) for i, row in enumerate(passages)
            ))
            assert db.execute('PRAGMA integrity_check').fetchone() == ('ok',)
        staged.replace(path)
    finally:
        staged.unlink(missing_ok=True)
    editions.append(dict(id=book_id, title=title, version=args.version, notes=args.notes,
                         languages=['sa', 'hi', 'en'], bytes=path.stat().st_size,
                         sha256=hashlib.sha256(path.read_bytes()).hexdigest(), asset=asset, release=args.release,
                         chapters=[dict(number=1, title=title, start=0, count=len(passages), idPrefix=prefix)]))
(args.output / 'catalog.json').write_text(json.dumps(dict(schema=1, books=editions), ensure_ascii=False, indent=2)+'\n')
