import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extractCatalog, sectionIds, safeHtml } from './catalog.mjs';

test('catalog preserves every legacy question and its progress key', async () => {
  const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const catalog = extractCatalog(html);
  const items = catalog.flatMap(s => s.items);
  assert.deepEqual(catalog.map(s => s.id), sectionIds);
  assert.equal(new Set(items.map(x => x.id)).size, items.length);
  for (const section of catalog) section.items.forEach((q,i) => {
    assert.equal(q.id, section.id + '-' + (i + 1));
    assert.ok(q.title && q.text);
  });
  assert.ok(catalog.find(s => s.id === 'mq').items.length >= 88);
  assert.ok(html.includes('java-middle-study-v2'));
});
test('missing source sections fail rather than producing an empty catalog', () => {
  assert.throws(() => extractCatalog('<html></html>'), /Missing/);
});

test('rich answers retain original material and all broker chapters', async()=>{
  const html=await readFile(new URL('../../index.html',import.meta.url),'utf8');
  const catalog=extractCatalog(html);
  const mq=catalog.find(s=>s.id==='mq');
  assert.equal(new Set(mq.items.map(q=>q.chapter)).size,8);
  assert.ok(catalog.flatMap(s=>s.items).every(q=>q.html.length>0));
  assert.ok(catalog.flatMap(s=>s.items).some(q=>q.html.includes('<pre>')));
  assert.ok(catalog.flatMap(s=>s.items).some(q=>q.html.includes('<table>')));
});
test('answer sanitizer preserves educational markup but removes active content',()=>{
  const result=safeHtml('<p onclick="bad()">Hello <b>Java</b></p><script>bad()</script><a href="javascript:bad()">bad</a><a href="https://example.org">docs</a><div class="flow evil"><span>A</span><i>→</i></div>');
  assert.ok(result.includes('<b>Java</b>'));
  assert.ok(result.includes('class="flow"'));
  assert.ok(result.includes('https://example.org'));
  assert.ok(!/onclick|<script|javascript:|evil/.test(result));
});

test('all legacy test questions and cards preserve stable indexes',async()=>{
  const {extractBanks}=await import('./banks.mjs');
  const html=await readFile(new URL('../../index.html',import.meta.url),'utf8');
  const b=extractBanks(html);
  assert.equal(b.quiz.length,105);
  assert.equal(b.cards.length,92);
  assert.equal(b.quiz.filter(x=>x.section==='mq').length,56);
  assert.equal(b.cards.length-b.mqFlashStart,23);
});
