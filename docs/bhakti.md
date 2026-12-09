# Bhakti editions

Bhakti lists Hanuman Chalisa, Lakshmi Chalisa, Om Jai Jagdish Hare and Jai Lakshmi Mata from the public book catalog. Each download includes a separate SQLite database and a JPEG cover. An installed prayer and its cover open offline. In the shared SQLite format, the original prayer occupies the `sa` column. The reader labels it Original.

Keep each prayer ID and passage order stable so reading positions and notes point to the same verses. The chalisas retain their opening and closing verses, and the aarti refrains are included in the reading sequence.

Generate the databases with `python3 scripts/prepare-bhakti-editions.py <output-directory>`. Pass the next applicable `--version`, a new GitHub `--release` tag and prayer-specific `--notes`. Upload each changed database and its JPEG to the same release. Merge the matching generated entry into `docs/book-catalog.json` with the cover asset name, byte count and SHA-256 under `cover`. Use IDs beginning with `bhakti-` for downloadable prayers. Verify the release assets before publishing the catalog.

- Hanuman Chalisa is the traditional text attributed to Tulsidas. [Sringeri Vidya Bharati Foundation reference](https://www.svbfcanada.com/SVBF/SriHanumanChalisa-Hindi.pdf)
- Lakshmi Chalisa uses the Devanagari text from Nitya (getnitya.com), which marks its sacred-text data as public domain. [Text and credits](https://getnitya.com/en/lakshmi/lakshmi-chalisa/)
- Om Jai Jagdish Hare follows the traditional text attributed to Shardha Ram Phillauri. [Text reference](https://en.wikipedia.org/wiki/Om_Jai_Jagdish_Hare)
- Jai Lakshmi Mata uses a traditional sung version. [Sri Lakshmi text collection](https://sanskritdocuments.org/itrans/lakshmi/)
