import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const banks=JSON.parse(readFileSync(new URL('../src/generated/banks.json',import.meta.url),'utf8'));
const key='java-middle-study-v2',notebook='java-middle-mock-interview-notebook-v1';
test('theory, progress, search, backup and mobile',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{if(!localStorage.getItem('java-middle-study-v2'))localStorage.setItem('java-middle-study-v2',JSON.stringify({version:2,topics:{'core-1':{status:'known',note:'Прежняя заметка'}},quiz:{q0:{id:'q0',ok:false,choice:0,at:1}},flash:{0:'known'},history:[],theme:'light',last:'core-1',custom:'keep'}));});
 await page.goto('/#section=core&question=core-1');
 await expect(page.getByLabel('Личная заметка').first()).toHaveValue('Прежняя заметка');
 await page.getByLabel('Личная заметка').first().fill('Новая заметка');
 await page.getByRole('button',{name:'В избранное',exact:true}).first().click();
 await page.getByRole('link',{name:'Тесты',exact:true}).click();
 await page.getByRole('combobox',{name:'Тема',exact:true}).selectOption('wrong');
 await page.getByRole('button',{name:'Начать тест'}).click();
 const x=banks.quiz[0];
 await page.getByRole('button',{name:x.q[1][x.q[2] as number] as string,exact:true}).click();
 await page.getByRole('button',{name:'Проверить',exact:true}).click();
 await expect(page.getByText('Верно',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Карточки',exact:true}).click();
 await page.getByRole('button',{name:'Показать ответ',exact:true}).click();
 await page.getByRole('button',{name:'Знаю',exact:true}).click();
 await page.getByRole('link',{name:'Тесты',exact:true}).click();
 await expect(page.getByRole('button',{name:'Показать результат'})).toBeVisible();
 await page.getByRole('button',{name:'Показать результат'}).click();
 await expect(page.getByRole('heading',{name:'Тест завершён · 1 из 1'})).toBeVisible();
 const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!),key);
 expect(stored.topics['core-1'].note).toBe('Новая заметка');expect(stored.topics['core-1'].star).toBe(true);expect(stored.quiz.q0.ok).toBe(true);expect(stored.custom).toBe('keep');
 await page.getByRole('link',{name:'Настройки и история',exact:true}).click();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Экспорт всех данных (JSON)'}).click();expect((await download).suggestedFilename()).toContain('java-middle-backup');
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByRole('button',{name:'Меню разделов'})).toBeVisible();await page.getByRole('button',{name:'Меню разделов'}).click();await expect(page.getByRole('link',{name:/Kafka \/ RabbitMQ/}).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);expect(errors).toEqual([]);
});
test('mock, simulations and journal',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/#section=mock&scope=core');
 await page.getByRole('button',{name:'Начать мок'}).click();
 await page.getByPlaceholder('Черновик ответа (необязательно)').fill('Мой ответ');
 await page.getByRole('button',{name:'Пауза',exact:true}).click();
 await page.getByRole('button',{name:'Свериться с ответом'}).click();
 await page.getByRole('button',{name:'Знаю',exact:true}).click();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Завершить',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Тренировка завершена'})).toBeVisible();
 await page.getByRole('link',{name:'Симуляторы',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Kafka · ISR и acks'})).toBeVisible();
 await page.getByRole('combobox',{name:'ISR',exact:true}).selectOption('1');await expect(page.getByText('Запись отклонена: ISR < min.insync.replicas.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Доставить',exact:true}).click();await expect(page.getByText('Свободный credit: 2',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'ACK 1',exact:true}).click();await expect(page.getByText('Свободный credit: 3',{exact:true})).toBeVisible();
 await page.goto('/#section=liveCoding');
 await page.getByLabel('Название / краткая формулировка *').fill('Задача интервью');
 await page.getByLabel('Полный вопрос / условие *').fill('Условие задачи');
 await page.getByRole('button',{name:'Сохранить вопрос'}).click();
 await expect(page.getByRole('heading',{name:'Задача интервью'})).toBeVisible();
 await page.getByRole('button',{name:'Редактировать',exact:true}).click();await page.getByLabel('Название / краткая формулировка *').fill('Обновлённая задача');await page.getByRole('button',{name:'Сохранить изменения'}).click();
 expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!)[0].title,notebook)).toBe('Обновлённая задача');
 expect(errors).toEqual([]);
});

test('dashboard contrast, distinct groups and responsive brand',async({page})=>{
 await page.goto('/');
 const cta=page.getByRole('link',{name:'Начать тренировку',exact:true});
 const group=page.getByRole('region',{name:'Теория',exact:true});
 await expect(group.locator('.section-card')).toHaveCount(9);
 await expect(page.getByRole('region',{name:'Практика',exact:true}).locator('.section-card')).toHaveCount(3);
 await expect(page.locator('.brand img')).toHaveCSS('border-top-width','0px');
 const contrast=()=>cta.evaluate(el=>{
  const style=getComputedStyle(el);
  const lum=(s:string)=>{const a=s.match(/[\d.]+/g)!.slice(0,3).map(n=>Number(n)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*a[0]+.7152*a[1]+.0722*a[2];};
  const a=lum(style.color),b=lum(style.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 });
 await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
 await cta.hover();await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
 await page.getByRole('button',{name:'Переключить тему'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
 await cta.hover();await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
 for(const width of [390,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   await expect(cta).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 }
 await cta.click();await expect(page.getByRole('heading',{name:'Настрой тренировку'})).toBeVisible();
});

test('sidebar scrollbar is inset within the rounded card',async({page})=>{
  await page.setViewportSize({width:1280,height:550});
  await page.goto('/');
  const sidebar=page.locator('.sidebar');
  const nav=sidebar.locator('nav');
  await expect(sidebar).toHaveCSS('overflow-y','hidden');
  await expect(nav).toHaveCSS('overflow-y','auto');
  const geometry=await nav.evaluate(el=>{
    const inner=el.getBoundingClientRect(),outer=el.parentElement!.getBoundingClientRect();
    el.scrollTop=el.scrollHeight;
    return {top:inner.top-outer.top,right:outer.right-inner.right,bottom:outer.bottom-inner.bottom,scrollTop:el.scrollTop,overflow:el.scrollHeight-el.clientHeight};
  });
  expect(geometry.top).toBeGreaterThanOrEqual(12);
  expect(geometry.right).toBeGreaterThanOrEqual(12);
  expect(geometry.bottom).toBeGreaterThanOrEqual(12);
  expect(geometry.overflow).toBeGreaterThan(0);
  expect(geometry.scrollTop).toBeGreaterThan(0);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Меню разделов'}).click();
  await expect(nav).toHaveCSS('overflow-y','visible');
  await expect(nav).toHaveCSS('max-height','none');
});

test('guest retains access to the catalog and account setup fails gracefully',async({page})=>{
 await page.goto('/#section=core');
 await expect(page.getByRole('link',{name:'Войти и добавить вопрос'})).toBeVisible();
 await page.getByRole('link',{name:'Войти и добавить вопрос'}).click();
 await expect(page.getByRole('heading',{name:'Личный кабинет',exact:true})).toBeVisible();
 await expect(page.getByText('Облачное подключение ещё не настроено.',{exact:false})).toBeVisible();
 await page.getByRole('link',{name:/Java Core/}).first().click();
 await expect(page.locator('.question-card').first()).toBeVisible();
});
