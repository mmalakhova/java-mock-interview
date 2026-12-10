import { load } from 'cheerio';

export const sectionIds = ['core','concurrency','spring','data','buildtest','mq','net','devops','high','liveCoding','systemDesign','codeReview'];
export function extractCatalog(html) {
  const $ = load(html);
  return sectionIds.map(id => {
    const panel = $('#' + id);
    if (panel.length !== 1) throw new Error('Missing or duplicate section: ' + id);
    const label = $('nav button[data-tab="' + id + '"]').text().trim();
    const items = panel.find('.topic details').toArray().map((d, index) => {
      const title = $(d).find('summary').first().text().trim();
      const answer = $(d).find('.answer').first();
      if (!title || !answer.length) throw new Error('Invalid question: ' + id + '-' + (index + 1));
      return { id: id + '-' + (index + 1), section: id, title, text: answer.text().replace(/\s+/g,' ').trim() };
    });
    if (!label || !items.length) throw new Error('Empty section: ' + id);
    return { id, label, items };
  });
}
