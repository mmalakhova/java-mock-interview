import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, Coffee, History, Layers3, Menu, Moon, Search, Sun, Timer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import catalog from './generated/catalog.json';
import type { Section } from './types';
import { legacyUrl, readStudy, summarize } from '@/lib/study';

const sections: Section[] = catalog;
const questions = sections.flatMap(s=>s.items);
const practice = new Set(['liveCoding','systemDesign','codeReview']);
const tools = [['mock','Режим интервью'],['test','Тесты'],['review','Повторение'],['cards','Карточки'],['labs','Симуляторы'],['settings','Настройки и история']];
const normalize = (s:string) => s.toLowerCase().replace(/ё/g,'е').trim();
export default function App() {
  const [snapshot,setSnapshot] = useState(readStudy);
  const {state,available} = snapshot;
  const [dark,setDark] = useState(state.theme==='dark');
  const [query,setQuery] = useState('');
  const [menu,setMenu] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const reload = () => setSnapshot(readStudy());
    window.addEventListener('focus',reload); window.addEventListener('storage',reload); window.addEventListener('pageshow',reload);
    const keyboard=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus();}if(e.key==='Escape'){setQuery('');setMenu(false);}};
    window.addEventListener('keydown',keyboard);
    return ()=>{window.removeEventListener('focus',reload);window.removeEventListener('storage',reload);window.removeEventListener('pageshow',reload);window.removeEventListener('keydown',keyboard);};
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';},[dark]);
  const totals=summarize(questions,state);
  const words=normalize(query).split(/\s+/).filter(Boolean);
  const matches=useMemo(()=>{
    const terms=normalize(query).split(/\s+/).filter(Boolean);
    return terms.length?questions.filter(q=>terms.every(t=>normalize(q.title+' '+q.text+' '+(sections.find(s=>s.id===q.section)?.label||'')).includes(t))):[];
  },[query]);
  const last=questions.find(q=>q.id===state.last);
  const navSection=(s:Section)=>{
    const p=summarize(s.items,state);
    return <a key={s.id} className="nav-link" href={legacyUrl(s.id)}><span>{s.label}</span><small>{p.known}/{p.total}</small></a>;
  };
  return <div className="app-shell">
    <header className="topbar">
      <a href="./" className="brand"><img src="./assets/rose-icon.png" alt="" width="42" height="42"/><span><strong>JavaBloom</strong><small>Java Interview Studio</small></span></a>
      <div className="top-actions">
        <Button variant="outline" aria-label="Переключить тему" onClick={()=>setDark(d=>!d)}>{dark?<Sun size={18}/>:<Moon size={18}/>}<span className="desktop-label">{dark?'Светлая':'Тёмная'}</span></Button>
        <Button className="menu-toggle" variant="outline" aria-label="Меню разделов" aria-expanded={menu} aria-controls="sections-nav" onClick={()=>setMenu(m=>!m)}>{menu?<X size={18}/>:<Menu size={18}/>}</Button>
      </div>
    </header>
    <div className="layout-new">
      <aside className={menu?'sidebar open':'sidebar'} id="sections-nav">
        <nav aria-label="Разделы подготовки">
          <button type="button" className="nav-link current" onClick={()=>{setQuery('');setMenu(false);}}><span>Обзор подготовки</span><Coffee size={16}/></button>
          <p>Теория</p>{sections.filter(s=>!practice.has(s.id)).map(navSection)}
          <p>Практика</p>{sections.filter(s=>practice.has(s.id)).map(navSection)}
          <p>Тренировки и данные</p>{tools.map(([id,label])=><a key={id} className="nav-link" href={legacyUrl(id)}>{label}</a>)}
        </nav>
      </aside>
      <main className="main-new">
        <div className="searchbox"><Search size={19}/><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти вопрос или тему…" aria-label="Поиск по вопросам"/>{query?<button aria-label="Очистить поиск" onClick={()=>setQuery('')}><X size={18}/></button>:<kbd>Ctrl K</kbd>}</div>
        {!available&&<p role="status" className="notice">Не удалось прочитать сохранённый прогресс. Проверь доступ к хранилищу в браузере.</p>}
        {words.length>0?<Card><h2>Результаты поиска · {matches.length}</h2><div className="result-list">{matches.map(q=><a key={q.id} className="result-item" href={legacyUrl(q.section,q.id)}><small>{sections.find(s=>s.id===q.section)?.label}</small><strong>{q.title}</strong><span>{q.text.slice(0,180)}{q.text.length>180?'…':''}</span></a>)}{matches.length===0&&<p className="muted-text">Ничего не найдено.</p>}</div></Card>:<>
          <section className="hero-new"><div><p className="eyebrow">Твоя учебная студия</p><h1>Подготовка к Java-интервью</h1><p className="muted-text">Теория, практика и прогресс — в одном месте.</p><Button asChild><a href={legacyUrl('mock')}><Timer size={17}/>Начать тренировку</a></Button></div><img className="hero-cup" src="./assets/rose-icon.png" alt=""/></section>
          <div className="stat-grid-new">{[{label:'Вопросов и задач',value:totals.total,Icon:BookOpen},{label:'Знаю',value:totals.known,Icon:CheckCircle2},{label:'Нужно повторить',value:totals.weak,Icon:Layers3},{label:'Завершено сессий',value:state.history.length,Icon:History}].map(({label,value,Icon})=><Card key={label} className="stat-new"><Icon size={19}/><strong>{value}</strong><span>{label}</span></Card>)}</div>
          <div className="overview-new"><Card><div className="card-title"><h2>Учебные разделы</h2><span className="muted-text">{totals.known} / {totals.total}</span></div><div className="section-grid">{sections.map(s=>{const p=summarize(s.items,state);const percent=p.total?Math.round(p.known/p.total*100):0;return <a className="section-card" key={s.id} href={legacyUrl(s.id)}><div><span>{s.label}</span><ArrowUpRight size={16}/></div><small>{p.known} из {p.total} · {percent}%</small><progress max={p.total||1} value={p.known} aria-label={'Прогресс '+s.label}/></a>;})}</div></Card>
          <div className="right-column"><Card><h2>Продолжить подготовку</h2>{last?<a className="result-item" href={legacyUrl(last.section,last.id)}><small>Последний вопрос</small><strong>{last.title}</strong></a>:<p className="muted-text">Выбери тему или начни с короткого теста.</p>}<div className="quick-links"><Button asChild><a href={legacyUrl('test')}>Пройти тест</a></Button><Button asChild variant="outline"><a href={legacyUrl('review')}>Повторение</a></Button></div></Card>
          <Card><h2>История тренировок</h2>{state.history.length?state.history.slice(-4).reverse().map((h,i)=><div className="history-row" key={i}><span>{h.kind} · {h.topic}</span><small>{h.result}</small></div>):<p className="muted-text">Здесь появятся результаты тестов и моков.</p>}</Card></div></div>
        </>}
        <footer>JavaBloom · Предпросмотр React. Учебные разделы открываются в совместимом интерфейсе. <a href={legacyUrl()}>Открыть прежнюю версию</a>.</footer>
      </main>
    </div>
  </div>;
}
