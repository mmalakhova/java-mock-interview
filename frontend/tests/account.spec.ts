import {test,expect} from '@playwright/test';
import type {BrowserContext,Page} from '@playwright/test';
test.skip(process.env.TEST_CLOUD!=='1','Requires fake cloud build');
const owners=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const questionId='community-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
type Row={id:string;author_id:string|null;section:string;title:string;answer:string;company:string;difficulty:string;chapter:string;source:string;status:string;position:number;created_at:string;updated_at:string};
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
  if(u.pathname==='/auth/v1/token'){const body=req.postDataJSON();return reply(session(String(body.email).includes('test1')?1:0));}
  if(u.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers});
  const authorization=req.headers().authorization||'';
  const owner=(()=>{try{return JSON.parse(Buffer.from(authorization.split('.')[1],'base64url').toString()).sub;}catch{return '';}})();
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
   if(method==='GET')return reply(rows.filter(r=>r.status==='published'));
   if(!owners.includes(owner))return reply({message:'Not authorized'},401);
   if(method==='POST'){const body=req.postDataJSON();const now=new Date().toISOString();const row={...body,id:questionId,author_id:owner,source:'community',status:'published',position:100000,created_at:now,updated_at:now};rows.push(row);return reply([row],201);}
   if(method==='PATCH'){if(!own.length)return reply([]);Object.assign(own[0],req.postDataJSON(),{updated_at:new Date().toISOString()});return reply(own);}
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
 await page.getByRole('button',{name:'Добавить вопрос',exact:true}).click();
 await page.getByLabel('Раздел вопроса').selectOption('mq');
 await page.getByLabel('Вопрос *',{exact:true}).fill('Мой уникальный вопрос про offset');
 await page.getByRole('button',{name:'Сохранить вопрос',exact:true}).click();
 await expect(page.getByText('Вопрос опубликован в общем банке.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Редактировать',exact:true}).click();
 await page.getByLabel('Ответ и объяснение').fill('<img src=x onerror=alert(1)>\ncommitSync()');
 await page.getByRole('button',{name:'Сохранить вопрос',exact:true}).click();
 await page.getByRole('link',{name:/Мой уникальный вопрос про offset/}).click();
 const card=page.locator('#question-'+questionId);
 await expect(card).toBeVisible();
 await expect(card.getByText('<img src=x onerror=alert(1)>',{exact:false})).toBeVisible();
 await expect(card.locator('img')).toHaveCount(0);
 await card.getByLabel('Личная заметка').fill('private cloud note');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('java-middle-study-v2')!).topics['core-1'].note)).toBe('guest note');
 expect(await page.evaluate(id=>JSON.parse(localStorage.getItem('java-middle-study-v2:user:'+id)!).topics['personal-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'].note,owners[0])).toBe('private local note');
 await page.getByLabel('Поиск по вопросам').fill('Мой уникальный вопрос про offset');
 await expect(page.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 const other=await browser.newContext({baseURL:'http://127.0.0.1:4173'});
 try{await mockApi(other,rows);const p=await other.newPage();await login(p,0);await expect(p.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 await p.getByRole('link',{name:/Мой уникальный вопрос про offset/}).click();
 await expect(p.locator('#question-'+questionId).getByLabel('Личная заметка')).toHaveValue('private cloud note');
 await p.goto('/#section=account');await p.getByRole('button',{name:'Выйти',exact:true}).click();await login(p,1);
 await p.goto('/#section=mq&question='+questionId);
 await expect(p.locator('#question-'+questionId).getByLabel('Личная заметка')).toHaveValue('');
 await expect(p.getByRole('button',{name:'Редактировать',exact:true})).toHaveCount(0);
 await p.goto('/#section=account');await p.getByRole('button',{name:'Выйти',exact:true}).click();
 await p.goto('/#section=mq&question='+questionId);await expect(p.locator('#question-'+questionId)).toBeVisible();
 }finally{await other.close();}
 await page.goto('/#section=myQuestions');
 await expect(page.getByRole('link',{name:/Мой уникальный вопрос про offset/})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Удалить',exact:true}).click();
 await expect(page.getByText('Вопрос удалён.',{exact:true})).toBeVisible();expect(rows).toHaveLength(0);
});
