import {test,expect} from '@playwright/test';
import type {BrowserContext,Page} from '@playwright/test';
test.skip(process.env.TEST_CLOUD!=='1','Requires fake cloud build');
const owners=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
const questionId='community-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
type Row={id:string;author_id:string|null;section:string;title:string;answer:string;company:string;difficulty:string;chapter:string;source:string;status:string;moderation_note:string;position:number;created_at:string;updated_at:string};
const progress=new Map<string,any>();
const applied=new Set<string>();
const empty=()=>({version:2,topics:{},quiz:{},flash:{},history:[],last:null,theme:'light'});
function token(owner:string){const b=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url');return b({alg:'HS256',typ:'JWT'})+'.'+b({sub:owner,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.fake-signature';}
function session(index:number){
 const owner=owners[index],email='test'+index+'@example.com';
 return {access_token:token(owner),token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'refresh-'+index,user:{id:owner,aud:'authenticated',role:'authenticated',email,app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()}};
}
async function mockApi(context:BrowserContext,rows:Row[]){
 await context.route('https://javabloom-test.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','content-type':'application/json'};
  const reply=(data:unknown,status=200)=>route.fulfill({status,headers,body:JSON.stringify(data)});
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(u.pathname==='/auth/v1/token'){const body=req.postDataJSON();return reply(session(String(body.email).includes('test2')?2:String(body.email).includes('test1')?1:0));}
  if(u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers});
  const authorization=req.headers().authorization||'';
  const owner=(()=>{try{return JSON.parse(Buffer.from(authorization.split('.')[1],'base64url').toString()).sub;}catch{return '';}})();
  if(u.pathname==='/rest/v1/rpc/is_question_moderator')return reply(owner===owners[2]);
  if(u.pathname==='/rest/v1/question_moderation_events')return reply([]);
  if(u.pathname==='/rest/v1/rpc/review_question'){
    if(owner!==owners[2])return reply({message:'Forbidden'},403);
    const b=req.postDataJSON(),row=rows.find(r=>r.id===b.p_id);
    if(!row)return reply({message:'Missing'},404);
    Object.assign(row,{status:b.p_status,moderation_note:b.p_status==='published'?'':b.p_note,updated_at:new Date().toISOString()});
    return reply(row);
  }
  if(u.pathname==='/rest/v1/study_banks')return reply({payload:{quiz:[],cards:[],mqFlashStart:0}});
  if(u.pathname==='/rest/v1/study_progress'){
    const value=progress.get(owner);
    return reply(value?[{state:value}]:[]);
  }
  if(u.pathname==='/rest/v1/rpc/apply_study_patch'){
    const b=req.postDataJSON();
    if(b.p_owner!==owner)return reply({message:'Owner mismatch'},403);
    let s=progress.get(owner)||empty();
    if(!applied.has(b.p_operation)){
      const p=b.p_patch;
      if(p.replace)s=p.replace;
      else{
       for(const k of ['topics','quiz','flash'])for(const [id,value] of Object.entries(p[k]||{})){
         if(value===null)delete s[k][id];else s[k][id]=k==='topics'?{...s[k][id],...value as object}:value;
       }
       if('last' in p)s.last=p.last;if('theme' in p)s.theme=p.theme;if(p.append)s.history=[...s.history,...p.append].slice(-200);
      }
      progress.set(owner,s);applied.add(b.p_operation);
    }
    return reply(s);
  }
  if(u.pathname==='/rest/v1/questions'){
   const id=u.searchParams.get('id')?.replace(/^eq\./,'');
   const own=rows.filter(r=>r.author_id===owner&&(!id||r.id===id));
   if(method==='GET')return reply(rows.filter(r=>r.status==='published'||r.author_id===owner||owner===owners[2]));
   if(!owners.includes(owner))return reply({message:'Not authorized'},401);
   if(method==='POST'){const body=req.postDataJSON();const now=new Date().toISOString();const row={...body,id:questionId,author_id:owner,source:'community',status:'pending',moderation_note:'',position:100000,created_at:now,updated_at:now};rows.push(row);return reply([row],201);}
   if(method==='PATCH'){if(!own.length)return reply([]);Object.assign(own[0],req.postDataJSON(),{status:'pending',moderation_note:'',updated_at:new Date().toISOString()});return reply(own);}
   if(method==='DELETE'){if(!own.length)return reply([]);rows.splice(rows.indexOf(own[0]),1);return reply([{id:own[0].id}]);}
  }
  return reply({message:'Unexpected mock endpoint '+u.pathname},400);
 });
}
async function login(page:Page,index:number){await page.goto('/#section=account');await page.getByLabel('Email',{exact:true}).fill('test'+index+'@example.com');await page.getByLabel('Пароль',{exact:true}).fill('test-password-123');await page.getByRole('button',{name:'Войти',exact:true}).click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();}
test('shared question CRUD, safe text and private cloud progress (mock API)',async({browser,page,context})=>{
 const rows:Row[]=[];await mockApi(context,rows);
 await page.addInitScript(()=>{if(!localStorage.getItem('java-middle-study-v2'))localStorage.setItem('java-middle-study-v2',JSON.stringify({version:2,topics:{'core-1':{note:'guest note'}},history:[],quiz:{},flash:{}}));});
 await login(page,0);
 await expect(page.locator('.profile-card')).toHaveCSS('gap','16px');
 await expect(page.locator('.profile-card')).toHaveCSS('padding-top','24px');
 await page.getByRole('button',{name:'Добавить вопрос',exact:true}).click();
 await expect(page.locator('.personal-form')).toHaveCSS('gap','16px');
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator('.profile-card')).toHaveCSS('padding-top','16px');
 await expect(page.locator('.personal-form .form-grid-new')).toHaveCSS('gap','14px');
 expect(await page.locator('.personal-form').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await page.setViewportSize({width:1280,height:720});
 await page.getByLabel('Раздел вопроса').selectOption('mq');
 await page.getByLabel('Вопрос *',{exact:true}).fill('Мой уникальный вопрос про offset');
 await page.getByRole('button',{name:'Отправить на модерацию',exact:true}).click();
 await expect(page.getByText('Вопрос отправлен на модерацию.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Редактировать',exact:true}).click();
 await page.getByLabel('Ответ и объяснение').fill('<b>literal markup</b>\ncommitSync()');
 await page.getByRole('button',{name:'Отправить на модерацию',exact:true}).click();
 await expect(page.getByText('На модерации',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Открыть в каталоге'})).toHaveCount(0);
 const modContext=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{
  await mockApi(modContext,rows);const mod=await modContext.newPage();await login(mod,2);
  await mod.getByRole('link',{name:'Админка · Модерация'}).click();
  await expect(mod.getByRole('heading',{name:'Модерация вопросов'})).toBeVisible();
  await expect(mod.locator('.moderation-card')).toHaveCSS('gap','16px');
  await expect(mod.locator('.moderation-row')).toHaveCSS('padding-top','20px');
  await mod.setViewportSize({width:390,height:844});
  await expect(mod.locator('.moderation-row')).toHaveCSS('padding-top','14px');
  expect(await mod.locator('.moderation-row').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await mod.setViewportSize({width:1280,height:720});
  await mod.getByRole('button',{name:'Одобрить',exact:true}).click();
  await expect(mod.getByText('Статус изменён: Опубликован',{exact:true})).toBeVisible();
 }finally{await modContext.close();}
 await page.getByRole('button',{name:'Обновить',exact:true}).click();
 await page.getByRole('link',{name:'Открыть в каталоге'}).click();
 const card=page.locator('#question-'+questionId);
 await expect(card).toBeVisible();
 await expect(card.getByText('<b>literal markup</b>',{exact:false})).toBeVisible();
 await expect(card.locator('.study-prose b')).toHaveCount(0);
 await card.getByLabel('Личная заметка').fill('private cloud note');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('java-middle-study-v2')!).topics['core-1'].note)).toBe('guest note');
 await expect.poll(()=>progress.get(owners[0])?.topics[questionId]?.note).toBe('private cloud note');
 await page.getByLabel('Поиск по вопросам').fill('Мой уникальный вопрос про offset');
 await expect(page.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 const other=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{await mockApi(other,rows);const p=await other.newPage();await login(p,0);await expect(p.getByRole('link',{name:'Открыть в каталоге'})).toBeVisible();
 await p.getByRole('link',{name:'Открыть в каталоге'}).click();
 await expect(p.locator('#question-'+questionId).getByLabel('Личная заметка')).toHaveValue('private cloud note');
 await p.goto('/#section=account');await p.getByRole('button',{name:'Выйти',exact:true}).click();await login(p,1);
 await p.goto('/#section=mq&question='+questionId);
 await expect(p.locator('#question-'+questionId).getByLabel('Личная заметка')).toHaveValue('');
 await expect(p.getByRole('button',{name:'Редактировать',exact:true})).toHaveCount(0);
 await p.goto('/#section=account');await p.getByRole('button',{name:'Выйти',exact:true}).click();
 await p.goto('/#section=mq&question='+questionId);await expect(p.locator('#question-'+questionId)).toBeVisible();
 }finally{await other.close();}
 await page.goto('/#section=myQuestions');
 await expect(page.getByRole('link',{name:'Открыть в каталоге'})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Редактировать',exact:true}).click();
 await page.getByRole('button',{name:'Отправить на модерацию',exact:true}).click();
 await expect(page.getByText('На модерации',{exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Удалить',exact:true}).click();
 await expect(page.getByText('Вопрос удалён.',{exact:true})).toBeVisible();expect(rows).toHaveLength(0);
});
