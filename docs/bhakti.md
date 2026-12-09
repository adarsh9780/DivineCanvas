# Bhakti editions

The first app build with Bhakti includes Hanuman Chalisa, Lakshmi Chalisa, Om Jai Jagdish Hare and Jai Lakshmi Mata. Original Devanagari text and newly written Hindi and English meanings are bundled. In the shared SQLite format, the original prayer occupies the `sa` column. The reader labels it Original.

Each prayer has its own SQLite file and version. Keep the prayer ID and passage order stable in later editions so saved positions and notes keep pointing to the same passages. The two chalisas retain their opening and closing verses. The aarti refrains are included in the reading sequence.

Generate assets with `python3 scripts/prepare-bhakti-editions.py <output-directory>`. For a downloadable update, pass the next applicable `--version`, a new GitHub `--release` tag and prayer-specific `--notes`. Upload the changed databases as release assets, then merge the matching entries from the generated catalog into `docs/book-catalog.json`. Publish only the changed entries and keep their SHA-256 and byte counts intact. Use IDs beginning with `bhakti-` for downloadable prayers. Bhakti shows available editions with release notes. The reader can open the installed edition offline after download, and the app falls back to its bundled copy when a downloaded replacement is removed.

- Hanuman Chalisa is the traditional text attributed to Tulsidas. [Sringeri Vidya Bharati Foundation reference](https://www.svbfcanada.com/SVBF/SriHanumanChalisa-Hindi.pdf)
- Lakshmi Chalisa uses the Devanagari text from Nitya (getnitya.com), which marks its sacred-text data as public domain. [Text and credits](https://getnitya.com/en/lakshmi/lakshmi-chalisa/)
- Om Jai Jagdish Hare follows the traditional text attributed to Shardha Ram Phillauri. [Text reference](https://en.wikipedia.org/wiki/Om_Jai_Jagdish_Hare)
- Jai Lakshmi Mata uses a traditional sung version. [Sri Lakshmi text collection](https://sanskritdocuments.org/itrans/lakshmi/)
