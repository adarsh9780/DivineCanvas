#!/usr/bin/env python3
"""Convert a dictionary source into the DivineCanvas indexed dictionary format."""
import argparse
import hashlib
import json
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path
from zipfile import ZipFile

SCHEMA = """
PRAGMA user_version = 1;
CREATE TABLE dictionary_metadata (
    id TEXT NOT NULL, source_language TEXT NOT NULL, target_language TEXT NOT NULL
);
CREATE TABLE definitions (
    term TEXT NOT NULL, part TEXT NOT NULL, definition TEXT NOT NULL, ordinal INTEGER PRIMARY KEY
);
CREATE INDEX definitions_term_ordinal ON definitions (term, ordinal);
"""


def wordnet_entries(source):
    with ZipFile(source) as archive:
        names = archive.namelist()
        synsets = {}
        for name in names:
            if name.startswith(("noun.", "verb.", "adj.", "adv.")) and name.endswith(".json"):
                section = json.loads(archive.read(name))
                synsets.update((key, entry.get("definition", [])) for key, entry in section.items())
        if not synsets:
            raise ValueError("WordNet archive contains no synsets")

        for name in names:
            if name.startswith("entries-") and name.endswith(".json"):
                entries = json.loads(archive.read(name))
                for term, parts in entries.items():
                    for part, entry in parts.items():
                        for sense in entry.get("sense", []):
                            for definition in synsets.get(sense["synset"], []):
                                yield term.lower(), part, definition


def write_dictionary(output, metadata, entries, notices=()):
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as directory:
        temporary = Path(directory) / "dictionary.db"
        with closing(sqlite3.connect(temporary)) as db:
            with db:
                db.executescript(SCHEMA)
                db.execute("INSERT INTO dictionary_metadata VALUES (?, ?, ?)", metadata)
                db.execute("CREATE TABLE dictionary_notices (name TEXT PRIMARY KEY, content TEXT NOT NULL)")
                db.executemany("INSERT INTO dictionary_notices VALUES (?, ?)", notices)
                count = db.executemany(
                    "INSERT INTO definitions (term, part, definition) VALUES (?, ?, ?)", entries
                ).rowcount
                if not count:
                    raise ValueError("Dictionary contains no definitions")
            if db.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                raise ValueError("Dictionary integrity check failed")
        temporary.replace(output)
    with output.open("rb") as data:
        digest = hashlib.file_digest(data, "sha256").hexdigest()
    print(json.dumps({"id": metadata[0], "bytes": output.stat().st_size, "sha256": digest, "definitions": count}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("format", choices=["wordnet"])
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    notices = Path(__file__).resolve().parent.parent / "resources/dictionary/notices"
    attribution = (
        "Open English WordNet 2025, by the Open English WordNet community, based on Princeton WordNet. "
        "DivineCanvas converted the published JSON into indexed SQLite word forms and definitions. "
        "Source: https://en-word.net/downloads. CC BY 4.0: https://creativecommons.org/licenses/by/4.0/."
    )
    write_dictionary(args.output, ("wordnet-2025", "en", "en"), wordnet_entries(args.source), [
        ("Attribution", attribution),
        *((path.name, path.read_text(encoding="utf-8")) for path in sorted(notices.iterdir())),
    ])


if __name__ == "__main__":
    main()
