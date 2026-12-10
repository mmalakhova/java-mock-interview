import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, Coffee, History, Layers3, Menu, Moon, Search, Sun, Timer, X, Code2, Database, Network, Workflow, Terminal, Server, Globe, FlaskConical, LayoutDashboard, ClipboardList, Braces, GitPullRequest, PenLine, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import catalog from './generated/catalog.json';
import type { Section } from './types';
import { legacyUrl, readStudy, summarize, sectionUrl, mutateStudy, patchTopic } from '@/lib/study';
import type { TopicProgress } from './types';
import QuestionReader from './components/QuestionReader';
import {Quiz,Flashcards,Mock,Review} from './components/Training';
import Labs from './components/Labs';
import {Notebook,Settings} from './components/Notebook';
import {Account,PersonalQuestions,useAccount} from './components/Account';
import type {AccountState} from './components/Account';
import {usePersonal,toQuestion} from '@/lib/personal';
import {UserRound} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {useCloudStudy} from '@/lib/cloudStudy';
import {useTrainingBanks} from '@/lib/trainingBanks';
import Moderation,{useModerator} from '@/components/Moderation';

const baseSections: Section[] = catalog;
const practice = new Set(['liveCoding','systemDesign','codeReview']);
const topicIcons = {core:Braces,concurrency:Workflow,spring:Code2,data:Database,buildtest:FlaskConical,mq:Network,net:Globe,devops:Terminal,high:Server,liveCoding:Code2,systemDesign:LayoutDashboard,codeReview:GitPullRequest};
const tools = [['mock','Режим интервью'],['test','Тесты'],['review','Повторение'],['cards','Карточки'],['labs','Симуляторы'],['settings','Настройки и история'],['account','Личный кабинет'],['myQuestions','Мои публикации']];
const allIds = new Set([...baseSections.map(s=>s.id),...tools.map(t=>t[0]),'home','moderation']);
function readRoute(){const p=new URLSearchParams(location.hash.slice(1));const section=p.get('section')||'home';return {section:allIds.has(section)?section:'home',question:p.get('question')||undefined,scope:p.get('scope')||undefined};}
const routeTo=(section:string,question?:string)=>sectionUrl(section,question);
const normalize = (s:string) => s.toLowerCase().replace(/ё/g,'е').trim();
export default function App(){
  const account=useAccount();
  if(!account.ready)return <div className="account-loading" role="status">JavaBloom · Загрузка аккаунта…</div>;
  return <Studio key={account.session?.user.id||'guest'} account={account}/>;
}
function Studio({account}:{account:AccountState}) {
  const owner=account.session?.user.id;
  const cloud=usePersonal(owner);
  const moderator=useModerator(owner);
  const training=useTrainingBanks();
  const sections=useMemo(()=>baseSections.map(s=>({...s,items:supabase?cloud.rows.filter(r=>r.status==='published'&&r.section===s.id).map(toQuestion):s.items})),[cloud.rows]);
  const questions=useMemo(()=>sections.flatMap(s=>s.items),[sections]);
  const [snapshot,setSnapshot] = useState(()=>readStudy(owner));
  const progress=useCloudStudy(owner);
  const state=owner?progress.state:snapshot.state;
  const available=owner?progress.ready:snapshot.available;
  const [dark,setDark] = useState(state.theme==='dark');
  const [route,setRoute]=useState(readRoute);
  const [storageError,setStorageError]=useState('');
  const selected=sections.find(s=>s.id===route.section);
  const [query,setQuery] = useState('');
  const [menu,setMenu] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const navigateHome=()=>{location.hash='';setRoute({section:'home',question:undefined,scope:undefined});setQuery('');setMenu(false);};
  const closeMenu=()=>{setQuery('');setMenu(false);};
  const persist=(fn:()=>ReturnType<typeof readStudy>)=>{try{setSnapshot(fn());setStorageError('');return true;}catch{setStorageError('Не удалось сохранить изменение. Проверь доступ к localStorage; сохранённые данные не были заменены.');return false;}};
  const save=(fn:(s:typeof state)=>typeof state,replace=false)=>owner?progress.save(fn,replace):persist(()=>mutateStudy(fn));
  const reload=()=>{if(owner){void progress.refresh();return;}const snap=readStudy();setSnapshot(snap);if(snap.available)setDark(snap.state.theme==='dark');};
  const onPatch=(id:string,patch:Partial<TopicProgress>)=>save(s=>({...s,topics:{...s.topics,[id]:{...s.topics[id],...patch,updated:Date.now()}}}));
  const onRead=(id:string)=>save(s=>s.last===id?s:{...s,last:id});
  const toggleTheme=()=>{const next=!dark;setDark(next);save(s=>({...s,theme:next?'dark':'light'}));};
  useEffect(()=>{const change=()=>{setRoute(readRoute());setQuery('');setMenu(false);window.scrollTo(0,0);};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
  useEffect(()=>{
    const reload = () => {if(owner)return;const snap=readStudy();setSnapshot(snap);if(snap.available)setDark(snap.state.theme==='dark');};
    window.addEventListener('focus',reload); window.addEventListener('storage',reload); window.addEventListener('pageshow',reload);
    const keyboard=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus();}if(e.key==='Escape'){setQuery('');setMenu(false);}};
    window.addEventListener('keydown',keyboard);
    return ()=>{window.removeEventListener('focus',reload);window.removeEventListener('storage',reload);window.removeEventListener('pageshow',reload);window.removeEventListener('keydown',keyboard);};
  },[]);
  useEffect(()=>{if(available)setDark(state.theme==='dark');},[available,state.theme]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';},[dark]);
  const totals=summarize(questions,state);
  const words=normalize(query).split(/\s+/).filter(Boolean);
  const matches=useMemo(()=>{
    const terms=normalize(query).split(/\s+/).filter(Boolean);
    return terms.length?questions.filter(q=>terms.every(t=>normalize(q.title+' '+q.text+' '+(sections.find(s=>s.id===q.section)?.label||'')).includes(t))):[];
  },[query,questions,sections]);
  const last=questions.find(q=>q.id===state.last);
  const navSection=(s:Section)=>{
    const p=summarize(s.items,state);
    return <a key={s.id} className={"nav-link"+(route.section===s.id?" current":"")} aria-current={route.section===s.id?"page":undefined} href={routeTo(s.id)} onClick={closeMenu}><span>{s.label}</span><small>{p.known}/{p.total}</small></a>;
  };
  const renderGroup=(kind:'theory'|'practice',label:string,description:string)=>{
    const items=sections.filter(s=>practice.has(s.id)===(kind==='practice'));
    const stats=summarize(items.flatMap(s=>s.items),state);
    const GroupIcon=kind==='theory'?BookOpen:PenLine;
    return <section className={'study-group '+kind} aria-labelledby={'group-'+kind}>
      <div className="study-group-header"><span className="group-icon"><GroupIcon size={21}/></span><div><h3 id={'group-'+kind}>{label}</h3><p>{description}</p></div><span className="group-count">{stats.known}/{stats.total}</span></div>
      <div className="section-grid">{items.map(s=>{const p=summarize(s.items,state);const percent=p.total?Math.round(p.known/p.total*100):0;const Icon=topicIcons[s.id as keyof typeof topicIcons]||BookOpen;return <a className="section-card" key={s.id} href={routeTo(s.id)} onClick={closeMenu}><div className="section-card-top"><span className="topic-icon"><Icon size={18}/></span><span className="section-name">{s.label}</span><ArrowUpRight className="section-arrow" size={15}/></div><div className="section-meta"><small>{p.known} из {p.total}</small><small>{percent}%</small></div><progress max={p.total||1} value={p.known} aria-label={'Прогресс '+s.label}/></a>;})}</div>
    </section>;
  };
  return <div className="app-shell">
    <header className="topbar">
      <a href="#section=home" onClick={closeMenu} className="brand"><img src="./assets/rose-icon.png" alt="" width="42" height="42"/><span><strong>JavaBloom</strong><small>Java Interview Studio</small></span></a>
      <div className="top-actions"><Button asChild variant="outline"><a href="#section=account" aria-label="Личный кабинет" onClick={closeMenu}><UserRound size={18}/><span className="desktop-label">{owner?"Профиль":"Войти"}</span></a></Button>
        <Button variant="outline" aria-label="Переключить тему" onClick={toggleTheme}>{dark?<Sun size={18}/>:<Moon size={18}/>}<span className="desktop-label">{dark?'Светлая':'Тёмная'}</span></Button>
        <Button className="menu-toggle" variant="outline" aria-label="Меню разделов" aria-expanded={menu} aria-controls="sections-nav" onClick={()=>setMenu(m=>!m)}>{menu?<X size={18}/>:<Menu size={18}/>}</Button>
      </div>
    </header>
    <div className="layout-new">
      <aside className={menu?'sidebar open':'sidebar'} id="sections-nav">
        <nav aria-label="Разделы подготовки">
          <button type="button" className={"nav-link"+(route.section==="home"?" current":"")} onClick={navigateHome}><span>Обзор подготовки</span><Coffee size={16}/></button>
          <div className="sidebar-group theory"><h2 className="nav-heading"><BookOpen size={15}/>Теория</h2>{sections.filter(s=>!practice.has(s.id)).map(navSection)}</div>
          <div className="sidebar-group practice"><h2 className="nav-heading"><PenLine size={15}/>Практика</h2>{sections.filter(s=>practice.has(s.id)).map(navSection)}</div>
          <div className="sidebar-group training"><h2 className="nav-heading"><ClipboardList size={15}/>Тренировки и данные</h2>{(moderator.allowed?[...tools,['moderation','Админка · Модерация']]:tools).map(([id,label])=><a key={id} className={"nav-link"+(route.section===id?" current":"")} aria-current={route.section===id?"page":undefined} href={sectionUrl(id)} onClick={closeMenu}>{label}</a>)}</div>
        </nav>
      </aside>
      <main className="main-new">
        <div className="searchbox"><Search size={19}/><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти вопрос или тему…" aria-label="Поиск по вопросам"/>{query?<button aria-label="Очистить поиск" onClick={()=>setQuery('')}><X size={18}/></button>:<kbd>Ctrl K</kbd>}</div>
        {storageError&&<p role="alert" className="notice">{storageError}</p>}
        {supabase&&cloud.loading&&<p role="status" className="muted-text">Обновление общего каталога…</p>}
        {cloud.error&&<Card><p role="alert">{cloud.error}</p><Button variant="outline" onClick={()=>void cloud.refresh()}>Повторить загрузку каталога</Button></Card>}
        {owner&&<div className="cloud-note" role="status">{progress.error||(!progress.ready?'Загрузка прогресса…':progress.pending?'Сохранение в облаке: '+progress.pending:'Прогресс синхронизирован')}{progress.error&&<Button variant="outline" onClick={()=>void progress.refresh()}>Повторить синхронизацию</Button>}</div>}
        {!owner&&!available&&<p role="status" className="notice">Не удалось прочитать сохранённый прогресс.</p>}
        {words.length>0?<Card><h2>Результаты поиска · {matches.length}</h2><div className="result-list">{matches.map(q=><a key={q.id} className="result-item" href={routeTo(q.section,q.id)} onClick={closeMenu}><small>{sections.find(s=>s.id===q.section)?.label}</small><strong>{q.title}</strong><span>{q.text.slice(0,180)}{q.text.length>180?'…':''}</span></a>)}{matches.length===0&&<p className="muted-text">Ничего не найдено.</p>}</div></Card>:selected?<><PersonalQuestions key={'personal-'+selected.id} sections={sections} cloud={cloud} owner={owner} section={selected.id}/><QuestionReader key={'reader-'+selected.id} section={selected} state={state} questionId={route.question} onPatch={onPatch} onRead={onRead}/>{practice.has(selected.id)&&<Notebook key={'notebook-'+selected.id} section={selected.id} owner={owner}/>}</>:route.section==="review"?<Review state={state} sections={sections} save={save}/>:route.section==="account"?<Account account={account} sections={sections} cloud={cloud} state={state}/>:route.section==="myQuestions"?<PersonalQuestions sections={sections} cloud={cloud} owner={owner}/>:route.section==="moderation"?<Moderation allowed={moderator.allowed} loading={moderator.loading} sections={sections} onChanged={cloud.refresh}/>:route.section==="settings"?<Settings state={state} reload={reload} save={save} owner={owner}/>:route.section==="home"?<>
          <section className="hero-new"><div className="hero-copy"><p className="eyebrow"><Sparkles size={14}/>Твоя учебная студия</p><h1>Подготовка к Java-интервью</h1><p className="muted-text">Теория, практика и прогресс — в одном месте.</p><div className="hero-actions"><Button asChild><a href={sectionUrl('mock')}><Timer size={17}/>Начать тренировку</a></Button></div></div><div className="hero-art" aria-hidden="true"><img className="hero-offer" src="./assets/job-offer.webp" width="256" height="256" alt=""/></div></section>
          <div className="stat-grid-new">{[{label:'Вопросов и задач',value:totals.total,Icon:BookOpen},{label:'Знаю',value:totals.known,Icon:CheckCircle2},{label:'Нужно повторить',value:totals.weak,Icon:Layers3},{label:'Завершено сессий',value:state.history.length,Icon:History}].map(({label,value,Icon})=><Card key={label} className="stat-new"><Icon size={19}/><strong>{value}</strong><span>{label}</span></Card>)}</div>
          <div className="overview-new"><div className="study-overview"><div className="card-title"><h2>Учебные разделы</h2><span className="muted-text">{totals.known} из {totals.total} освоено</span></div>{renderGroup('theory','Теория','Вопросы, объяснения и внутренние механизмы')}{renderGroup('practice','Практика','Задачи, архитектура и разбор кода')}</div>
          <div className="right-column"><Card><h2>Продолжить подготовку</h2>{last?<a className="result-item" href={routeTo(last.section,last.id)} onClick={closeMenu}><small>Последний вопрос</small><strong>{last.title}</strong></a>:<p className="muted-text">Выбери тему или начни с короткого теста.</p>}<div className="quick-links"><Button asChild><a href={sectionUrl('test')}>Пройти тест</a></Button><Button asChild variant="outline"><a href={sectionUrl('review')}>Повторение</a></Button></div></Card>
          <Card><h2>История тренировок</h2>{state.history.length?state.history.slice(-4).reverse().map((h,i)=><div className="history-row" key={i}><span>{h.kind} · {h.topic}</span><small>{h.result}</small></div>):<p className="muted-text">Здесь появятся результаты тестов и моков.</p>}</Card></div></div>
        </>:null}
        <div hidden={words.length>0||route.section!=="test"} className="persistent-view">{training.banks?<Quiz state={state} sections={sections} scope={route.section==="test"?route.scope:undefined} save={save} banks={training.banks}/>:<Card><p>{training.error||'Загрузка тестов…'}</p>{training.error&&<Button onClick={()=>void training.refresh()}>Повторить загрузку</Button>}</Card>}</div>
        <div hidden={words.length>0||route.section!=="cards"} className="persistent-view">{training.banks?<Flashcards state={state} sections={sections} save={save} banks={training.banks}/>:<Card><p>{training.error||'Загрузка карточек…'}</p>{training.error&&<Button onClick={()=>void training.refresh()}>Повторить загрузку</Button>}</Card>}</div>
        <div hidden={words.length>0||route.section!=="mock"} className="persistent-view"><Mock state={state} sections={sections} scope={route.section==="mock"?route.scope:undefined} save={save}/></div>
        <div hidden={words.length>0||route.section!=="labs"} className="persistent-view"><Labs/></div>
        <footer>JavaBloom · Java Interview Studio. {!supabase&&<a href={legacyUrl()}>Открыть прежнюю версию</a>}</footer>
      </main>
    </div>
  </div>;
}
