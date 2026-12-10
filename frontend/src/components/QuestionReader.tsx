import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, Copy, ExternalLink, Star, Check, Circle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { legacyUrl, summarize } from '@/lib/study';
import type { Section, StudyState, TopicProgress, TopicStatus, Question } from '@/types';

type Filter='all'|'new'|'weak'|'learning'|'known'|'star';
const filters:[Filter,string][]=[['all','Все'],['new','Не оценены'],['weak','Нужно повторить'],['learning','Не до конца'],['known','Знаю'],['star','Избранное']];
const labels:Record<TopicStatus,string>={'':'Не оценено',known:'Знаю',weak:'Нужно повторить',learning:'Не до конца'};
type Props={section:Section;state:StudyState;questionId?:string;onPatch:(id:string,patch:Partial<TopicProgress>)=>void;onRead:(id:string)=>void};
function Answer({question,progress,onPatch}:{question:Question;progress:TopicProgress;onPatch:Props['onPatch']}) {
  const ref=useRef<HTMLDivElement>(null);
  const [copy,setCopy]=useState('');
  async function copyCode(){
    const code=Array.from(ref.current?.querySelectorAll('pre')||[]).map(el=>el.textContent||'').join('\n\n');
    try{await navigator.clipboard.writeText(code);setCopy('Код скопирован');}catch{setCopy('Копирование недоступно. Выдели код вручную.');}
  }
  return <div className="question-answer">
    <div className="study-prose" ref={ref} dangerouslySetInnerHTML={{__html:question.html}}/>
    {question.html.includes('<pre')&&<div className="copy-row"><Button variant="outline" type="button" onClick={copyCode}><Copy size={14}/>Копировать код</Button><small role="status">{copy}</small></div>}
    <div className="question-actions">
      <span className="muted-text">Как хорошо ты знаешь этот вопрос?</span>
      <div className="status-actions">{(['weak','learning','known'] as const).map(status=><button type="button" key={status} aria-pressed={progress.status===status} className={'status-choice '+status+(progress.status===status?' selected':'')} onClick={()=>onPatch(question.id,{status:progress.status===status?'':status,reviewed:Date.now()})}>{status==='known'?<Check size={15}/>:status==='weak'?<RotateCcw size={15}/>:<Circle size={15}/>} {labels[status]}</button>)}</div>
      <label className="note-label" htmlFor={'note-'+question.id}>Личная заметка</label>
      <textarea id={'note-'+question.id} className="note-input" value={progress.note||''} onChange={e=>onPatch(question.id,{note:e.target.value})} placeholder="Запиши сложный момент или свой пример…" rows={3}/>
      {progress.mockAnswer&&<details className="mock-answer"><summary>Мой последний ответ на моке</summary><pre>{progress.mockAnswer}</pre></details>}
    </div>
  </div>;
}
export default function QuestionReader({section,state,questionId,onPatch,onRead}:Props) {
  const [filter,setFilter]=useState<Filter>('all');
  const [chapter,setChapter]=useState('');
  const [localQuery,setLocalQuery]=useState('');
  const [opened,setOpened]=useState<Set<string>>(()=>new Set(questionId?[questionId]:[]));
  const chapters=useMemo(()=>Array.from(new Set(section.items.map(q=>q.chapter).filter(Boolean))),[section]);
  useEffect(()=>{
    if(!questionId)return;
    if(!section.items.some(q=>q.id===questionId))return;
    setFilter('all');setChapter('');setLocalQuery('');setOpened(prev=>new Set([...prev,questionId]));onRead(questionId);
    const timer=setTimeout(()=>document.getElementById('question-'+questionId)?.scrollIntoView({block:'start'}),70);
    return ()=>clearTimeout(timer);
  },[questionId,section]);
  const list=section.items.filter(q=>{
    const p=state.topics[q.id]||{};
    const match=filter==='all'||(filter==='new'?!p.status:filter==='star'?p.star:p.status===filter);
    const terms=localQuery.toLowerCase().replace(/ё/g,'е').trim().split(/\s+/).filter(Boolean);
    return match&&(!chapter||q.chapter===chapter)&&terms.every(t=>(q.title+' '+q.text).toLowerCase().replace(/ё/g,'е').includes(t));
  });
  const stats=summarize(section.items,state);
  function toggle(q:Question){const was=opened.has(q.id);setOpened(prev=>{const next=new Set(prev);if(next.has(q.id))next.delete(q.id);else next.add(q.id);return next;});if(!was)onRead(q.id);}
  return <>
    <Card className="reader-heading"><p className="eyebrow"><BookOpen size={15}/> {['liveCoding','systemDesign','codeReview'].includes(section.id)?'Практическая подготовка':'Теоретическая подготовка'}</p><h1>{section.title}</h1><p className="muted-text">{section.description}</p><div className="reader-progress"><progress value={stats.known} max={stats.total||1} aria-label="Освоено вопросов"/><span>{stats.known} из {stats.total} освоено</span></div><div className="reader-links"><Button variant="outline" onClick={()=>{const before=new Set(opened);setOpened(new Set(list.map(q=>q.id)));setTimeout(()=>{window.print();setOpened(before);},100);}}>Печать раздела</Button>{section.id==='mq'&&<><Button variant="outline" asChild><a href="#section=test&scope=kafka">Тест Kafka</a></Button><Button variant="outline" asChild><a href="#section=test&scope=rabbit">Тест RabbitMQ</a></Button><Button variant="outline" asChild><a href="#section=labs">Лаборатории брокеров</a></Button></>}</div></Card>
    {chapters.length>0&&<Card className="chapter-picker"><h2>Главы курса</h2><div className="chapter-list"><button type="button" aria-pressed={!chapter} onClick={()=>setChapter('')}>Все главы</button>{chapters.map(c=><button type="button" key={c} aria-pressed={chapter===c} onClick={()=>setChapter(chapter===c?'':c)}>{c}<small>{section.items.filter(q=>q.chapter===c).length}</small></button>)}</div></Card>}
    <Card className="reader-filters"><label htmlFor="local-search">Поиск внутри раздела</label><input id="local-search" value={localQuery} onChange={e=>setLocalQuery(e.target.value)} placeholder="Например, RecordAccumulator"/><div className="filter-list">{filters.map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div><div className="reader-filter-footer"><span className="muted-text">{list.length} из {stats.total} вопросов</span><button type="button" onClick={()=>setOpened(new Set(list.map(q=>q.id)))}>Раскрыть все</button><button type="button" onClick={()=>setOpened(new Set())}>Свернуть все</button></div></Card>
    <div className="question-list">{list.map((q,i)=>{const p=state.topics[q.id]||{};const open=opened.has(q.id);return <div key={q.id}>
      {q.chapter&&q.chapter!==list[i-1]?.chapter&&<h2 className="question-chapter">{q.chapter}</h2>}
      <article className="question-card" id={'question-'+q.id}><div className="question-head"><button type="button" className="question-toggle" aria-expanded={open} aria-controls={'answer-'+q.id} onClick={()=>toggle(q)}><span className={'question-dot '+(p.status||'new')} title={labels[p.status||'']}/><span>{q.title}{q.personal&&<small className="personal-tag">Вопрос сообщества</small>}</span><ChevronDown size={18} className={open?'rotated':''}/></button><button type="button" className={'question-star '+(p.star?'starred':'')} aria-label={p.star?'Удалить из избранного':'В избранное'} aria-pressed={!!p.star} onClick={()=>onPatch(q.id,{star:!p.star})}><Star size={18} fill={p.star?'currentColor':'none'}/></button></div>
      {open&&<div id={'answer-'+q.id}><Answer question={q} progress={p} onPatch={onPatch}/></div>}</article></div>;})}
      {!list.length&&<Card><p className="muted-text">Нет вопросов по выбранным фильтрам.</p><Button variant="outline" onClick={()=>{setFilter('all');setChapter('');setLocalQuery('');}}>Сбросить фильтры</Button></Card>}
    </div>
    {!!section.extras.length&&<Card><details className="extras"><summary>Дополнительные материалы и схемы раздела</summary>{section.extras.map((html,i)=><div className="study-prose extra-block" key={i} dangerouslySetInnerHTML={{__html:html}}/>)}</details></Card>}
  </>;
}
