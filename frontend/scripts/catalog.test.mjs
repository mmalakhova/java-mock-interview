import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extractCatalog, sectionIds } from './catalog.mjs';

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
