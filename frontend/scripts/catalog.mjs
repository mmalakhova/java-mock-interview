import { load } from 'cheerio';

export const sectionIds = ['core','concurrency','spring','data','buildtest','mq','net','devops','high','liveCoding','systemDesign','codeReview'];
const safeTags = new Set('p b strong i em code pre div span table thead tbody tfoot tr td th ul ol li a h2 h3 h4 h5 br hr small blockquote kbd samp sub sup dl dt dd'.split(' '));
const safeClasses = new Set(['flow','mq-flow','hint','muted','checklist','practice-grid','practice-card','section-kicker','intro','mq-trap']);
export function safeHtml(html) {
  const $ = load(html, {}, false);
  $('script,style,iframe,object,embed,svg,math,form,input,button,select,textarea,template').remove();
  $('*').each((_, node) => {
    const tag = node.tagName.toLowerCase();
    if (!safeTags.has(tag)) { $(node).replaceWith($(node).contents()); return; }
    for (const [name,value] of Object.entries(node.attribs || {})) {
      if (name==='class') {
        const kept=value.split(/\s+/).filter(c=>safeClasses.has(c)).join(' ');
        if(kept) $(node).attr(name,kept); else $(node).removeAttr(name);
      } else if (tag==='a' && name==='href' && /^https?:\/\//i.test(value)) {
        $(node).attr('target','_blank').attr('rel','noopener noreferrer');
      } else if (['td','th'].includes(tag) && ['colspan','rowspan'].includes(name) && /^\d+$/.test(value)) {
        // Preserve table geometry.
      } else $(node).removeAttr(name);
    }
    if (tag==='a' && $(node).attr('href')) $(node).attr('target','_blank').attr('rel','noopener noreferrer');
  });
  return $.html();
}
export function extractCatalog(html) {
  const $ = load(html);
  return sectionIds.map(id => {
    const panel = $('#' + id);
    if (panel.length !== 1) throw new Error('Missing or duplicate section: ' + id);
    const label = $('nav button[data-tab="' + id + '"]').text().trim();
    const intro = panel.children('.intro').first();
    const title = intro.find('h2').first().text().trim() || label;
    const description = intro.find('p').first().text().trim();
    let chapter = id==='mq' ? 'Основы Kafka и RabbitMQ' : '';
    const items = panel.find('.topic details').toArray().map((d,index) => {
      const preceding = $(d).closest('.topic').prevAll('.mq-chapter').first();
      if(preceding.length) chapter=preceding.text().trim();
      const title = $(d).find('summary').first().text().trim();
      const answer = $(d).find('.answer').first();
      if (!title || !answer.length) throw new Error('Invalid question: ' + id + '-' + (index + 1));
      return {id:id+'-'+(index+1),section:id,title,chapter,text:answer.text().replace(/\s+/g,' ').trim(),html:safeHtml(answer.html()||'')};
    });
    if(!label||!items.length) throw new Error('Empty section: '+id);
    // Keep static supporting material. Interactive panels remain available in legacy.
    const extras=panel.children().toArray().filter(node=>{
      const n=$(node);
      return (n.hasClass('intro')||n.hasClass('practice-grid')) && !n.is(intro) && !n.find('button,input,select,textarea,form').length;
    }).map(n=>safeHtml($.html(n)));
    return {id,label,title,description,items,extras};
  });
}
