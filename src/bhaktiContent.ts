export function isBhaktiBook(id: string) {
  return id.startsWith('bhakti-');
}

export function bhaktiCategory(id: string) {
  if (id === 'bhakti-hanuman' || id === 'bhakti-lakshmi-chalisa') return 'Chalisa';
  if (id === 'bhakti-jagdish' || id === 'bhakti-lakshmi-aarti') return 'Aarti';
}

export function bhaktiSource(id: string) {
  switch (id) {
    case 'bhakti-hanuman': return 'https://www.svbfcanada.com/SVBF/SriHanumanChalisa-Hindi.pdf';
    case 'bhakti-jagdish': return 'https://en.wikipedia.org/wiki/Om_Jai_Jagdish_Hare';
    case 'bhakti-lakshmi-chalisa': return 'https://getnitya.com/en/lakshmi/lakshmi-chalisa/';
    case 'bhakti-lakshmi-aarti': return 'https://sanskritdocuments.org/itrans/lakshmi/';
  }
}
