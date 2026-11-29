import html,json,re,sys,unicodedata
from pathlib import Path
if len(sys.argv) != 2:
    raise SystemExit('Usage: python3 scripts/check-hindi-alignment-pilot.py CHAPTER_HTML_DIRECTORY')
root=Path(__file__).resolve().parent.parent
base=Path(sys.argv[1])
def clean(text):
    text=html.unescape(re.sub(r'<[^>]+>','',text))
    return text.strip()
def key(text):
    text=re.sub(r'^ॐ\s*','',text)
    return ''.join(c for c in unicodedata.normalize('NFC',text) if unicodedata.category(c)[0] in 'LM')
manifest=json.loads((root/'src/data/itihasa-manifest.json').read_text())
for book in ('ramayana','mahabharata'):
    page=(base/f'{book}-1.html').read_text()
    elements=list(re.finditer(r'<p\b[^>]*data-layer="(original|translation-hi)"[^>]*>(.*?)</p>',page,re.S))
    source=[]
    for m in elements:
        if m[1]=='original':
            sa=clean(m[2]); source.append([sa,''])
        elif source:
            if source[-1][1]: raise ValueError('Unexpected extra Hindi paragraph')
            source[-1][1]=clean(m[2])
    chapter=manifest[book]['chapters'][0]
    rows=json.loads((root/f'src/data/itihasa-{book}.local.json').read_text())[:chapter['count']]
    keys=[key(c[0]) for c in source]
    # The first Ramayana source block has a chapter heading before its verse.
    if book=='ramayana':
        keys[0]=key(source[0][0].split('\n',1)[1])
    cursor=0
    mappings=[]
    for i,(sa,_) in enumerate(rows,1):
        k=key(sa)
        candidates=[(start,end) for start in range(len(keys)) for end in range(start+1,min(len(keys),start+4)+1) if ''.join(keys[start:end])==k]
        if len(candidates)!=1 or candidates[0][0]<cursor: continue
        start,end=candidates[0];cursor=end
        mappings.append({'id':f"{chapter['idPrefix']}:{i}",'source_blocks':[start+1,end],'has_hindi':all(row[1] for row in source[start:end])})
    result={'source_blocks':len(source),'source_with_hindi':sum(bool(hi) for _,hi in source),'app_passages':len(rows),'sanskrit_matches':len(mappings),'matches_with_complete_hindi':sum(m['has_hindi'] for m in mappings),'matches_spanning_multiple_blocks':sum(a!=b for a,b in (m['source_blocks'] for m in mappings)),'mappings':mappings}
    (base/f'{book}-alignment.json').write_text(json.dumps(result,indent=2)+'\n')
    print(book,{k:v for k,v in result.items() if k!='mappings'})
