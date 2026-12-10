import {test,expect} from '@playwright/test';
import type {BrowserContext,Page} from '@playwright/test';
test.skip(process.env.TEST_CLOUD!=='1','Requires fake cloud build');
const owners=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const questionId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
type Row={id:string;user_id:string;section:string;title:string;answer:string;company:string;difficulty:string;created_at:string;updated_at:string};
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
  if(u.pathname==='/auth/v1/token'){const body=req.postDataJSON();return reply(session(String(body.email).includes('test1')?1:0));}
  if(u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers});
  if(u.pathname==='/rest/v1/personal_questions'){
   const authorization=req.headers().authorization||'';
   const owner=owners.find(id=>authorization==='Bearer '+token(id))||(()=>{try{return JSON.parse(Buffer.from(authorization.split('.')[1],'base64url').toString()).sub;}catch{return '';}})();
   if(!owners.includes(owner))return reply({message:'Not authorized'},401);
   const id=u.searchParams.get('id')?.replace(/^eq\./,'');
   const own=rows.filter(r=>r.user_id===owner&&(!id||r.id===id));
   if(method==='GET')return reply(own);
   if(method==='POST'){const body=req.postDataJSON();const now=new Date().toISOString();const row={...body,id:questionId,user_id:owner,created_at:now,updated_at:now};rows.push(row);return reply([row],201);}
   if(method==='PATCH'){if(!own.length)return reply([]);Object.assign(own[0],req.postDataJSON(),{updated_at:new Date().toISOString()});return reply(own);}
   if(method==='DELETE'){if(!own.length)return reply([]);rows.splice(rows.indexOf(own[0]),1);return reply([{id:own[0].id}]);}
  }
  return reply({message:'Unexpected mock endpoint '+u.pathname},400);
 });
}
async function login(page:Page,index:number){await page.goto('/#section=account');await page.getByLabel('Email',{exact:true}).fill('test'+index+'@example.com');await page.getByLabel('Пароль',{exact:true}).fill('test-password-123');await page.getByRole('button',{name:'Войти',exact:true}).click();await expect(page.getByRole('button',{name:'Выйти',exact:true})).toBeVisible();}
test('personal question CRUD, safe text, second browser and account isolation (mock API)',async({browser,page,context})=>{
 const rows:Row[]=[];await mockApi(context,rows);
 await page.addInitScript(()=>{if(!localStorage.getItem('java-middle-study-v2'))localStorage.setItem('java-middle-study-v2',JSON.stringify({version:2,topics:{'core-1':{note:'guest note'}},history:[],quiz:{},flash:{}}));});
 await login(page,0);
 await page.getByRole('button',{name:'Добавить вопрос',exact:true}).click();
 await page.getByLabel('Раздел вопроса').selectOption('mq');
 await page.getByLabel('Вопрос *',{exact:true}).fill('Мой уникальный вопрос про offset');
 await page.getByRole('button',{name:'Сохранить вопрос',exact:true}).click();
 await expect(page.getByText('Вопрос сохранён в облаке.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Редактировать',exact:true}).click();
 await page.getByLabel('Ответ и объяснение').fill('<img src=x onerror=alert(1)>\ncommitSync()');
 await page.getByRole('button',{name:'Сохранить вопрос',exact:true}).click();
 await page.getByRole('link',{name:/Мой уникальный вопрос про offset/}).click();
 const card=page.locator('#question-personal-'+questionId);
 await expect(card).toBeVisible();
 await expect(card.getByText('<img src=x onerror=alert(1)>',{exact:false})).toBeVisible();
 await expect(card.locator('img')).toHaveCount(0);
 await card.getByLabel('Личная заметка').fill('private local note');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('java-middle-study-v2')!).topics['core-1'].note)).toBe('guest note');
 expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('java-middle-study-v2:user:'+id)!).topics['personal-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'].note,owners[0])).toBe('private local note');
 await page.getByLabel('Поиск по вопросам').fill('Мой уникальный вопрос про offset');
 await expect(page.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 const other=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{await mockApi(other,rows);const p=await other.newPage();await login(p,0);await expect(p.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 await p.getByRole('button',{name:'Выйти',exact:true}).click();await login(p,1);await expect(p.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toHaveCount(0);
 }finally{await other.close();}
 await page.goto('/#section=myQuestions');
 await expect(page.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Удалить',exact:true}).click();
 await expect(page.getByText('Вопрос удалён.',{exact:true})).toBeVisible();expect(rows).toHaveLength(0);
});
