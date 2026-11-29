# Offline Hindi epics pilot

DivineCanvas books and book downloads must remain free and must never be monetized. Before bundling or publishing a book database, verify redistribution rights for the exact translation, transcription, and any other included text in the intended distribution territories. Free access to a scan is separate from redistribution permission. The existing Itihasa corpus caveat in [the roadmap](roadmap.md) still applies to the exact files used by the app.

The pilot uses Pandit Rajaram Shastri's historical Hindi commentaries as leads. Verse & Place identifies them as public domain and records the author’s death in 1948. Its digital alignment was used for comparison only. Before shipping, check the underlying printed editions and derive or verify the Hindi text against the scans. Do not import modern editorial additions without applicable reuse terms.

- Ramayana: [printed scan](https://archive.org/details/in.ernet.dli.2015.483228), [Bala Kanda 1 comparison](https://www.verseandplace.com/read/ramayana-sanskrit/1).
- Mahabharata: [printed scan](https://archive.org/details/in.ernet.dli.2015.343656), [Adi Parva 1 comparison](https://www.verseandplace.com/read/mahabharata-sanskrit/1).
- [Edition and source notes](https://www.verseandplace.com/sources).

| Opening chapter | App passages | Comparison blocks with Hindi | Unique ordered Sanskrit matches | Matched app passages with Hindi for all blocks |
|---|---:|---:|---:|---:|
| Bala Kanda 1 | 81 | 80 of 101 | 23 | 18 |
| Adi Parva 1 | 225 | 34 of 300 | 39 | 6 |

Save the two comparison pages as ramayana-1.html and mahabharata-1.html in a scratch directory. Run `python3 scripts/check-hindi-alignment-pilot.py SCRATCH_DIRECTORY` to generate mapping candidates with stable app IDs and source block ranges. The matcher allows up to four consecutive source blocks per app passage. It matches normalized Sanskrit in order without guessing at edition differences. Matching the Sanskrit anchor does not certify the Hindi translation. Verify candidate text against the scan and review gaps before importing it. Unmatched entries should stay blank.

This is a coverage and alignment check, not a shippable Hindi edition. No Hindi text is bundled by the pilot.
