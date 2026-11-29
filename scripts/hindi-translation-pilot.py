"""Persist and collect a fixed-size Hindi translation pilot. No app data is changed."""
import json
from pathlib import Path
import sqlite3
import sys
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / 'books/hindi-translation-pilot.sqlite3'
MODELS = ('anthropic/claude-haiku-5.5:batch', 'deepseek/deepseek-v4.1-flash-1017:batch')
TERMINAL = {'completed', 'failed', 'expired', 'cancelled'}
STYLE = """Translate the Sanskrit into easy, natural modern Hindi for a general reader. Use the English only to cross-check meaning. Preserve every clause, name, number, question, negation, and who did what. Keep connected questions connected. Explain genuinely unfamiliar terms briefly in parentheses, e.g. कृतज्ञ (उपकार मानने वाला). Prefer सच बोलता है to सत्यवादी when it reads more naturally. Do not introduce ideas absent from the Sanskrit or repeat the source. Return only Hindi translation."""

def api(path, payload=None):
    with (ROOT / '.env').open() as env:
        key = next(line.partition('=')[2].strip().strip('"\'') for line in env
                   if line.partition('=')[0].strip().removeprefix('export ') == 'OPENROUTER_API_KEY')
    request = urllib.request.Request('https://openrouter.ai/api/v1/' + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.load(response)

def passages():
    manifest = json.loads((ROOT / 'src/data/itihasa-manifest.json').read_text())
    for book in ('ramayana', 'mahabharata'):
        entries = json.loads((ROOT / f'src/data/itihasa-{book}.local.json').read_text())
        yield book, entries, manifest[book]['chapters']

def main(action):
    DB.parent.mkdir(exist_ok=True)
    with sqlite3.connect(DB) as db:
        db.executescript("""
          CREATE TABLE IF NOT EXISTS source(id TEXT PRIMARY KEY, sanskrit TEXT, english TEXT);
          CREATE TABLE IF NOT EXISTS draft(passage_id TEXT, run TEXT, model TEXT, hindi TEXT,
            review TEXT DEFAULT 'unreviewed', raw TEXT, PRIMARY KEY(passage_id,run,model));
          CREATE TABLE IF NOT EXISTS jobs(model TEXT PRIMARY KEY, id TEXT, status TEXT, raw TEXT);
        """)
        if action == 'import':
            scratch = Path(sys.argv[2])
            first = {b: chapters[0]['idPrefix'] for b,_,chapters in passages()}
            for filename, run, model in (
                ('results.jsonl','local-sanskrit','qwen3-4b'),
                ('results-assisted.jsonl','local-assisted','qwen3-4b'),
                ('results-indic.jsonl','local-sanskrit','indictrans2-onnx'),
                ('results-openrouter.jsonl','openrouter-standard',None),
            ):
                for row in map(json.loads, (scratch/filename).read_text().splitlines()):
                    pid = f"{first[row['book']]}:{row['passage']}"
                    if 'sa' in row:
                        db.execute('INSERT OR IGNORE INTO source VALUES (?,?,?)',(pid,row['sa'],row['en']))
                    db.execute('INSERT OR IGNORE INTO draft(passage_id,run,model,hindi,raw) VALUES (?,?,?,?,?)',
                               (pid,run,model or row['model'],row['hi'],json.dumps(row,ensure_ascii=False)))
        elif action == 'submit':
            requests = []
            for _, entries, chapters in passages():
                for n in range(50):
                    chapter = chapters[n*(len(chapters)-1)//49]
                    offset = chapter['count']//2
                    pid = f"{chapter['idPrefix']}:{offset+1}"
                    sa,en = entries[chapter['start']+offset]
                    db.execute('INSERT OR IGNORE INTO source VALUES (?,?,?)',(pid,sa,en))
                    requests.append({'custom_id':pid.replace(':','__'),'body':{'messages':[
                        {'role':'system','content':STYLE},
                        {'role':'user','content':f'संस्कृत मूल:\n{sa}\n\nEnglish reference:\n{en}'}
                    ],'max_tokens':420,'reasoning':{'effort':'none'}}})
            assert len({r['custom_id'] for r in requests}) == 100
            db.commit()
            for model in MODELS:
                if db.execute('SELECT 1 FROM jobs WHERE model=?',(model,)).fetchone():
                    continue
                payload = {'endpoint':'/v1/chat/completions','model':model,'requests':requests}
                # Persist intent before POST so an ambiguous network error never causes an automatic duplicate.
                db.execute('INSERT INTO jobs VALUES (?,?,?,?)',(model,None,'submitting',None))
                db.commit()
                try:
                    job = api('batches',payload)
                except urllib.error.HTTPError as error:
                    if error.code < 500:
                        db.execute('DELETE FROM jobs WHERE model=?',(model,))
                        db.commit()
                    print(model,'HTTP',error.code,error.read().decode()[:500],flush=True)
                    continue
                db.execute('UPDATE jobs SET id=?, status=?, raw=? WHERE model=?',
                           (job['id'],job['status'],json.dumps(job),model))
                db.commit()
                print(model,job['id'],job['status'],flush=True)
        elif action == 'collect':
            for model, job_id, status in db.execute('SELECT model,id,status FROM jobs').fetchall():
                if not job_id:
                    print(model,status)
                    continue
                job = api(f'batches/{job_id}')
                status = job['status']
                db.execute('UPDATE jobs SET status=?,raw=? WHERE model=?',(status,json.dumps(job),model))
                print(model,job_id,status,job.get('request_counts'),flush=True)
                if status in TERMINAL:
                    for result in job.get('results') or []:
                        response = result.get('response') or {}
                        body = response.get('body',response)
                        choices = body.get('choices') or []
                        if choices:
                            choice = choices[0]
                            db.execute('INSERT OR IGNORE INTO draft(passage_id,run,model,hindi,raw) VALUES (?,?,?,?,?)',
                                (result['custom_id'].replace('__',':'),job_id,model,choice['message']['content'],json.dumps(result,ensure_ascii=False)))
                    db.commit()
        else:
            raise SystemExit('Use import SCRATCH_DIRECTORY, submit, or collect')
        print(db.execute('SELECT run,count(*) FROM draft GROUP BY run').fetchall())

if __name__ == '__main__':
    main(sys.argv[1])
