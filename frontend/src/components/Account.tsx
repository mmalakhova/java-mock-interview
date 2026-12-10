import {useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {UserRound,Cloud,Plus,Pencil,Trash2,RefreshCw} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {supabase,authRedirect} from '@/lib/supabase';
import {difficultyOptions,message,personalId,statusLabels} from '@/lib/personal';
import type {PersonalDraft,PersonalRow,usePersonal} from '@/lib/personal';
import type {Section,StudyState} from '@/types';
import {summarize} from '@/lib/study';
import {sectionUrl} from '@/lib/study';
export function useAccount(){
  const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState(!supabase),[recovery,setRecovery]=useState(false);
  useEffect(()=>{
    if(!supabase)return;
    let active=true;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      if(!active)return;
      setSession(next);setReady(true);
      if(event==='PASSWORD_RECOVERY'){setRecovery(true);location.hash='section=account';}
      if(event==='SIGNED_OUT')setRecovery(false);
    });
    return()=>{active=false;subscription.unsubscribe();};
  },[]);
  return {session,ready,recovery,completeRecovery:()=>setRecovery(false)};
}
export type AccountState=ReturnType<typeof useAccount>;
export function Account({account,sections,cloud,state}:{account:AccountState;sections:Section[];cloud:ReturnType<typeof usePersonal>;state:StudyState}){
  const [mode,setMode]=useState<'login'|'signup'|'reset'>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
  const user=account.session?.user;
  useEffect(()=>{setPassword('');setName(typeof user?.user_metadata?.display_name==='string'?user.user_metadata.display_name:'');},[user?.id]);
  const perform=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError('');setNotice('');try{await fn();}catch(e){setError(message(e));}finally{setBusy(false);}};
  if(!supabase)return <Card className="account-card account-surface"><h2>Личный кабинет</h2><p>Облачное подключение ещё не настроено. Учебные материалы доступны без регистрации.</p></Card>;
  const client=supabase;
  if(account.recovery&&user)return <Card className="account-card account-surface"><h2>Новый пароль</h2><form onSubmit={e=>{e.preventDefault();void perform(async()=>{const r=await client.auth.updateUser({password});if(r.error)throw r.error;setPassword('');account.completeRecovery();setNotice('Пароль изменён.');});}}><label className="field-new">Новый пароль<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label><Button disabled={busy}>Сохранить пароль</Button></form>{error&&<p role="alert">{error}</p>}</Card>;
  if(!user)return <Card className="account-card account-surface"><div className="account-title"><UserRound size={25}/><h2>Личный кабинет</h2></div><p className="muted-text">Войди, чтобы пополнять общий банк вопросов и синхронизировать личный прогресс.</p><div className="filter-list">{([['login','Вход'],['signup','Регистрация'],['reset','Забыли пароль?']] as const).map(([v,t])=><button type="button" key={v} aria-pressed={mode===v} onClick={()=>{setMode(v);setError('');setNotice('');setPassword('');}}>{t}</button>)}</div><form onSubmit={e=>{e.preventDefault();void perform(async()=>{
    if(mode==='reset'){const r=await client.auth.resetPasswordForEmail(email,{redirectTo:authRedirect()});if(r.error)throw r.error;setNotice('Если аккаунт существует, письмо для восстановления отправлено. Открой его в этом же браузере.');return;}
    if(mode==='signup'){const r=await client.auth.signUp({email,password,options:{emailRedirectTo:authRedirect()}});if(r.error)throw r.error;setNotice(r.data.session?'Аккаунт создан.':'Проверь почту и подтверди адрес в этом же браузере.');}
    else{const r=await client.auth.signInWithPassword({email,password});if(r.error)throw r.error;}
    setPassword('');
  });}}>
    <label className="field-new">Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{mode!=='reset'&&<label className="field-new">Пароль<input type="password" required minLength={mode==='signup'?8:undefined} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
    <Button disabled={busy}>{busy?'Выполняется…':mode==='signup'?'Создать аккаунт':mode==='reset'?'Отправить письмо':'Войти'}</Button>
  </form>{error&&<p role="alert" className="notice">{error}</p>}{notice&&<p role="status">{notice}</p>}</Card>;
  return <><Card className="account-surface profile-card"><div className="account-title"><UserRound size={25}/><h2>{name||'Личный кабинет'}</h2></div><p className="profile-email">{user.email}</p><p className="cloud-note"><Cloud size={17}/> Общий каталог · личный прогресс в облаке</p><form onSubmit={e=>{e.preventDefault();void perform(async()=>{const r=await client.auth.updateUser({data:{display_name:name.trim()}});if(r.error)throw r.error;setNotice('Имя сохранено.');});}}><label className="field-new">Имя в профиле<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><div className="status-actions"><Button disabled={busy}>Сохранить профиль</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>void perform(async()=>{const r=await client.auth.signOut({scope:'local'});if(r.error)throw r.error;})}>Выйти</Button></div></form>{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}<p className="muted-text">Оценки, заметки, избранное, история тестов и моков синхронизируются между устройствами. Журналы практических собеседований остаются локальными. Одобренные публикации видны всем — не добавляй конфиденциальную информацию.</p></Card><Card className="account-surface profile-progress"><h2>Мой прогресс</h2>{sections.map(s=>{const p=summarize(s.items,state);return <div className="reader-progress" key={s.id}><span>{s.label}</span><progress aria-label={'Прогресс: '+s.label} max={p.total||1} value={p.known}/><span>{p.known}/{p.total}</span></div>;})}</Card><PersonalQuestions sections={sections} cloud={cloud} owner={user.id}/></>;
}
export function PersonalQuestions({sections,cloud,owner,section}:{sections:Section[];cloud:ReturnType<typeof usePersonal>;owner?:string;section?:string}){
 const blank=():PersonalDraft=>({section:section||sections[0]?.id||'core',title:'',answer:'',company:'',difficulty:'Middle',chapter:''});
 const [draft,setDraft]=useState(blank),[edit,setEdit]=useState<PersonalRow|undefined>(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[query,setQuery]=useState('');
 const reset=()=>{setDraft(blank());setEdit(undefined);setOpen(false);};
 const rows=cloud.rows.filter(r=>r.source==='community'&&r.author_id===owner&&(!section||r.section===section)&&[r.title,r.answer,r.company].join(' ').toLowerCase().includes(query.toLowerCase()));
 const change=(k:keyof PersonalDraft,v:string)=>setDraft(d=>({...d,[k]:v}));
 const act=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setNotice('');try{await fn();}catch(e){setNotice('Ошибка: '+message(e));}finally{setBusy(false);}};
 return <Card className="personal-card account-surface"><div className="personal-heading"><div><h2>{section?'Пополнить общий банк':'Мои публикации'}</h2><p className="muted-text">{owner?'Мои публикации · '+rows.length+' в подборке':'Предлагай вопросы для общего банка'}</p></div>{owner?<Button disabled={busy} onClick={()=>{setDraft(blank());setEdit(undefined);setOpen(true);}}><Plus size={16}/>Добавить вопрос</Button>:<Button asChild><a href="#section=account">Войти и добавить вопрос</a></Button>}</div>
 {owner&&<>{open&&<form className="personal-form" onSubmit={e=>{e.preventDefault();void act(async()=>{await cloud.save(draft,edit);reset();setNotice('Вопрос отправлен на модерацию.');});}}>
 <h3>{edit?'Редактирование вопроса':'Новый вопрос'}</h3><p className="muted-text">После одобрения вопрос, ответ и источник будут публичными. Не добавляй персональные или конфиденциальные данные.</p>
 <div className="form-grid-new"><label className="field-new">Раздел<select aria-label="Раздел вопроса" value={draft.section} onChange={e=>setDraft(d=>({...d,section:e.target.value,chapter:''}))}>{sections.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><label className="field-new">Сложность<select value={draft.difficulty} onChange={e=>change('difficulty',e.target.value)}>{difficultyOptions.map(v=><option key={v}>{v}</option>)}</select></label></div>
 {draft.section==='mq'&&<label className="field-new">Глава<select aria-label="Глава брокеров" value={draft.chapter} onChange={e=>change('chapter',e.target.value)}><option value="">Без главы</option>{Array.from(new Set(sections.find(s=>s.id==='mq')?.items.map(q=>q.chapter).filter(Boolean)||[])).map(c=><option key={c}>{c}</option>)}</select></label>}<label className="field-new">Вопрос *<textarea required maxLength={500} rows={2} value={draft.title} onChange={e=>change('title',e.target.value)}/></label>
 <label className="field-new">Ответ и объяснение<textarea maxLength={50000} rows={6} value={draft.answer} onChange={e=>change('answer',e.target.value)} placeholder="Можно заполнить позже. Для одобрения нужен ответ. Код и переносы строк сохраняются."/></label>
 <label className="field-new">Компания или источник<input maxLength={200} value={draft.company} onChange={e=>change('company',e.target.value)}/></label><div className="status-actions"><Button type="submit" disabled={busy||!draft.title.trim()}>{busy?'Сохранение…':'Отправить на модерацию'}</Button><Button type="button" variant="outline" disabled={busy} onClick={reset}>Отмена</Button></div></form>}
 <div className="status-actions"><Button variant="outline" disabled={cloud.loading||busy} onClick={()=>void cloud.refresh()}><RefreshCw size={15}/>Обновить</Button>{!section&&<input className="personal-search" aria-label="Поиск личных вопросов" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск моих вопросов"/>}</div>
 {cloud.loading&&<p role="status" className="muted-text">Загрузка…</p>}{cloud.error&&<p role="alert" className="notice">{cloud.error}</p>}{notice&&<p role="status">{notice}</p>}
 {!cloud.loading&&!rows.length&&<p className="muted-text">Здесь появятся твои публикации.</p>}
 <div className="result-list">{rows.map(r=><article className="personal-row" key={r.id}><div className="result-item"><small>{sections.find(s=>s.id===r.section)?.label} · {r.difficulty}{r.company?' · '+r.company:''}</small><strong>{r.title}</strong><span className={'moderation-status '+r.status}>{statusLabels[r.status]}</span><span>{r.answer?'Ответ добавлен':'Нужно разобрать'}</span>{r.moderation_note&&<p className="moderation-note">Комментарий модератора: {r.moderation_note}</p>}{r.status==='published'&&<a href={sectionUrl(r.section,personalId(r.id))}>Открыть в каталоге</a>}</div><div className="status-actions">{r.status!=='archived'&&<Button variant="outline" disabled={busy} onClick={()=>{if(r.status==='published'&&!confirm('После изменения вопрос будет скрыт до повторной модерации. Продолжить?'))return;setEdit(r);setDraft({section:r.section,title:r.title,answer:r.answer,company:r.company,difficulty:r.difficulty,chapter:r.chapter});setOpen(true);}}><Pencil size={14}/>Редактировать</Button>}{['pending','changes_requested','rejected'].includes(r.status)&&<Button variant="outline" disabled={busy} onClick={()=>{if(confirm('Удалить предложенный вопрос?'))void act(async()=>{await cloud.remove(r);if(edit?.id===r.id)reset();setNotice('Вопрос удалён.');});}}><Trash2 size={14}/>Удалить</Button>}</div></article>)}</div></>}</Card>;
}
