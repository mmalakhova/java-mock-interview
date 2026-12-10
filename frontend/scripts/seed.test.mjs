import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extractCatalog,safeHtml} from './catalog.mjs';
test('production seed preserves all original questions, chapter order and rich answers',async()=>{
 const html=await readFile(new URL('../../index.html',import.meta.url),'utf8');
 const sql=await readFile(new URL('../../supabase/migrations/20261211000200_seed_questions.sql',import.meta.url),'utf8');
 const seed=JSON.parse(sql.split('$javabloom_seed$')[1]);
 const expected=extractCatalog(html).flatMap(s=>s.items.map((q,i)=>({id:q.id,section:q.section,title:q.title,chapter:q.chapter,position:i+1,answer:q.html})));
 assert.equal(seed.length,263);
 assert.deepEqual(seed.map(r=>({...r,answer:safeHtml(r.answer)})),expected);
});
