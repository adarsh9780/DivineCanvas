#!/usr/bin/env python3
"""Validate saved translation results and generate private offline iOS preview assets."""
import argparse
import hashlib
import json
import re
import sqlite3
import statistics
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / 'books'
DATA = ROOT / 'src/data'
BATCHES = BOOKS / 'translation-batches'
DEVANAGARI = re.compile(r'[अ-ह]')


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def batch_translations(paths):
    translations = {}
    for path in paths:
        with path.open(encoding='utf-8') as source:
            for line in source:
                row = json.loads(line)
                passage_id = row['custom_id'].replace('__', ':')
                response = row['response']
                choice, = response['body']['choices']
                text = choice['message']['content'].strip()
                if row['error'] or response['status_code'] != 200 or choice['finish_reason'] != 'stop':
                    raise ValueError(f'{path.name}: unsuccessful response for {passage_id}')
                if passage_id in translations:
                    raise ValueError(f'{path.name}: duplicate response for {passage_id}')
                translations[passage_id] = text
    return translations


def pilot_translations(ids):
    path = BOOKS / 'hindi-translation-pilot.sqlite3'
    with closing(sqlite3.connect(f'{path.as_uri()}?mode=ro', uri=True)) as conn:
        return {
            passage_id: conn.execute(
                """SELECT trim(hindi) FROM draft
                WHERE passage_id = ? AND length(trim(hindi)) > 0
                ORDER BY CASE WHEN model = 'openai/gpt-6-luna' AND run LIKE '%context%' THEN 0
                    WHEN run = 'batch-1795956770-UozhIDiwYx4irP6DdZUv' THEN 1
                    ELSE 2 END, run, model LIMIT 1""",
                (passage_id,),
            ).fetchone()[0]
            for passage_id in ids
        }


def prepare_book(name, chapters, paths, skipped, output):
    entries = read_json(DATA / f'itihasa-{name}.local.json')
    positions = {f"{chapter['idPrefix']}:{i + 1}": chapter['start'] + i
                 for chapter in chapters for i in range(chapter['count'])}
    if set(positions.values()) != set(range(len(entries))) or len(positions) != len(entries):
        raise ValueError(f'{name}: inconsistent passage metadata')
    batch = batch_translations(paths)
    if set(batch) != positions.keys() - set(skipped):
        missing = positions.keys() - set(skipped) - batch.keys()
        unexpected = batch.keys() - (positions.keys() - set(skipped))
        raise ValueError(f'{name}: {len(missing)} missing and {len(unexpected)} unexpected batch IDs')
    translations = {**batch, **pilot_translations(skipped)}
    final = output / f'{name}-hindi-preview.db'
    temp = final.with_suffix('.tmp')
    temp.unlink(missing_ok=True)
    flagged = []
    try:
        with closing(sqlite3.connect(temp)) as conn, conn:
            conn.execute('CREATE TABLE passages(position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, sa TEXT NOT NULL, en TEXT NOT NULL, hi TEXT NOT NULL)')
            rows = []
            for passage_id, position in positions.items():
                hindi = translations[passage_id]
                if not DEVANAGARI.search(hindi) or '\ufffd' in hindi:
                    raise ValueError(f'{passage_id}: malformed Hindi')
                sa, en = entries[position]
                if len(hindi) > max(350, 3 * len(sa)):
                    flagged.append(passage_id)
                rows.append((position, passage_id, sa, en, hindi))
            conn.executemany('INSERT INTO passages VALUES (?, ?, ?, ?, ?)', rows)
            if conn.execute('PRAGMA integrity_check').fetchone() != ('ok',):
                raise ValueError(f'{name}: invalid SQLite database')
        temp.replace(final)
    finally:
        temp.unlink(missing_ok=True)
    with final.open('rb') as asset:
        digest = hashlib.file_digest(asset, 'sha256').hexdigest()
    print(json.dumps({'book': name, 'passages': len(positions), 'batch': len(batch),
                      'pilot': len(skipped), 'medianHindiCharacters': statistics.median(map(len, translations.values())),
                      'lengthOutliers': len(flagged), 'sampleOutliers': flagged[:5]}))
    return final, {'name': f'{name}-hi-{digest[:12]}.db', 'bytes': final.stat().st_size, 'sha256': digest}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mahabharata-batches', nargs='+', type=Path)
    args = parser.parse_args()
    output = BATCHES / 'preview'
    output.mkdir(exist_ok=True)
    manifest = read_json(DATA / 'itihasa-manifest.json')
    books = [
        ('ramayana', [BATCHES / 'ramayana-hi.jsonl'], read_json(BOOKS / 'hindi-ramayana-batches.local.json')['skipped']),
    ]
    if args.mahabharata_batches:
        skipped = read_json(BOOKS / 'hindi-mahabharata-openai-batch.local.json')['skipped']
        books.append(('mahabharata', args.mahabharata_batches, skipped))
    module = ['export const hindiBookPreview = {']
    for name, paths, skipped in books:
        final, info = prepare_book(name, manifest[name]['chapters'], paths, skipped, output)
        module.append(f"  'itihasa-{name}': {{...{json.dumps(info)}, assetId: require('./{final.name}')}},")
    module.append('};')
    (output / 'index.ts').write_text('\n'.join(module) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
