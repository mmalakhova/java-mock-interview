import { readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { extractCatalog, sectionIds } from './catalog.mjs';
import { extractBanks } from './banks.mjs';

const root = new URL('../../', import.meta.url);
const target = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const catalog = extractCatalog(html);
const banks = extractBanks(html);
await mkdir(new URL('src/generated/', target), { recursive: true });
await mkdir(new URL('public/assets/', target), { recursive: true });
await cp(new URL('assets/', root), new URL('public/assets/', target), { recursive: true });
await writeFile(new URL('src/generated/catalog.json', target), JSON.stringify(catalog));
await writeFile(new URL('src/generated/banks.json', target), JSON.stringify(banks));
const bridge = `<script>
(() => {
  const allowed = new Set(${JSON.stringify([...sectionIds,'home','test','mock','review','cards','labs','settings'])});
  const params = new URLSearchParams(location.hash.slice(1));
  const section = params.get('section');
  const question = params.get('question');
  const scope = params.get('scope');
  if (allowed.has(section) && typeof window.jumpToTab === 'function') {
    window.jumpToTab(section);
    if (question && question.startsWith(section + '-')) {
      const topic = document.getElementById('topic-' + question);
      const details = topic?.querySelector('details');
      if (details) { details.open = true; requestAnimationFrame(() => topic.scrollIntoView({block:'start'})); }
    }
  }
  if (section==='test' && ['kafka','rabbit'].includes(scope)) {
    const select=document.getElementById('quizScope');
    if(select && [...select.options].some(o=>o.value===scope)){select.value=scope;select.dispatchEvent(new Event('change'));}
  }
  if(section==='mq' && scope==='labs') requestAnimationFrame(()=>document.querySelector('.mq-lab-grid')?.scrollIntoView({block:'start'}));
  const link = document.createElement('a');
  link.href = './index.html'; link.textContent = '← Новый кабинет'; link.className = 'vbtn';
  link.style.cssText = 'display:inline-block;text-decoration:none;white-space:nowrap';
  document.querySelector('.head-actions')?.prepend(link);
})();
</script>`;
if (!html.includes('</html>')) throw new Error('Legacy HTML closing tag not found');
await writeFile(new URL('public/legacy.html', target), html.replace('</html>', bridge + '</html>'));
console.log('Prepared', catalog.reduce((sum, s) => sum + s.items.length, 0), 'questions from the original application');
