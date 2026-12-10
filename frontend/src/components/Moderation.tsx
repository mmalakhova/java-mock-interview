import {useCallback,useEffect,useState} from 'react';
import {ShieldCheck,RefreshCw} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {fields,message,statusLabels} from '@/lib/personal';
import type {PersonalRow,QuestionStatus} from '@/lib/personal';
import type {Section} from '@/types';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';

export function useModerator(owner?:string){
 const [allowed,setAllowed]=useState(false),[loading,setLoading]=useState(!!owner),[error,setError]=useState('');
 const refresh=useCallback(async()=>{
  setLoading(!!owner);setAllowed(false);setError('');
  if(!owner||!supabase)return;
  try{const r=await supabase.rpc('is_question_moderator');if(r.error)throw r.error;setAllowed(r.data===true);}
  catch(e){setError(message(e));}finally{setLoading(false);}
 },[owner]);
 useEffect(()=>{void refresh();},[refresh]);
 return {allowed,loading,error,refresh};
}
const transitions:Record<QuestionStatus,[QuestionStatus,string][]>={
 pending:[['published','Одобрить'],['changes_requested','На доработку'],['rejected','Отклонить']],
 published:[['archived','В архив'],['changes_requested','На доработку']],
 changes_requested:[['pending','Вернуть на проверку']],
 rejected:[['pending','Вернуть на проверку']],
 archived:[['pending','Вернуть на проверку']]
};
type Event={id:number;question_id:string;moderator_id:string|null;from_status:QuestionStatus;to_status:QuestionStatus;note:string;created_at:string};
function ReviewCard({row,sections,busy,review}:{row:PersonalRow;sections:Section[];busy:boolean;review:(r:PersonalRow,s:QuestionStatus,note:string)=>Promise<void>}){
 const [note,setNote]=useState('');
 useEffect(()=>setNote(''),[row.updated_at]);
 return <article className="moderation-row">
  <div className="personal-heading"><span className={'moderation-status '+row.status}>{statusLabels[row.status]}</span><small>{sections.find(s=>s.id===row.section)?.label} · {row.difficulty}</small></div>
  <h3>{row.title}</h3>{row.chapter&&<p className="muted-text">{row.chapter}</p>}
  <p className="preserve-text moderation-answer">{row.answer||'Ответ пока не добавлен.'}</p>
  {row.company&&<p className="muted-text">Источник: {row.company}</p>}
  {row.moderation_note&&<p className="moderation-note">Предыдущее решение: {row.moderation_note}</p>}
  <label className="field-new">Комментарий модератора<textarea maxLength={2000} rows={2} value={note} onChange={e=>setNote(e.target.value)} placeholder="Причина отклонения, возврата или архивирования обязательна"/></label>
  {!row.answer.trim()&&row.status==='pending'&&<p className="muted-text">Без ответа одобрить вопрос нельзя.</p>}
  <div className="status-actions">{transitions[row.status].map(([status,label])=><Button key={status} variant={status==='published'?'default':'outline'} disabled={busy||(status==='published'&&!row.answer.trim())||(['changes_requested','rejected','archived'].includes(status)&&!note.trim())} onClick={()=>void review(row,status,note)}>{label}</Button>)}</div>
 </article>;
}
export default function Moderation({allowed,loading,sections,onChanged}:{allowed:boolean;loading:boolean;sections:Section[];onChanged:()=>Promise<void>}){
 const [rows,setRows]=useState<PersonalRow[]>([]),[events,setEvents]=useState<Event[]>([]),[filter,setFilter]=useState<QuestionStatus|'all'>('pending'),[section,setSection]=useState('all'),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const refresh=useCallback(async()=>{
  if(!allowed||!supabase)return;
  setBusy(true);setError('');
  try{
   const data:PersonalRow[]=[];
   for(let i=0;;i+=250){const r=await supabase.from('questions').select(fields).eq('source','community').order('created_at',{ascending:false}).order('id').range(i,i+249);if(r.error)throw r.error;const part=(r.data||[]) as PersonalRow[];data.push(...part);if(part.length<250)break;}
   const audit=await supabase.from('question_moderation_events').select('id,question_id,moderator_id,from_status,to_status,note,created_at').order('id',{ascending:false}).limit(30);
   if(audit.error)throw audit.error;
   setRows(data);setEvents((audit.data||[]) as Event[]);
  }catch(e){setError(message(e));}finally{setBusy(false);}
 },[allowed]);
 useEffect(()=>{if(allowed)void refresh();else{setRows([]);setEvents([]);}},[allowed,refresh]);
 async function review(r:PersonalRow,status:QuestionStatus,note:string){
  if(!allowed||!supabase||busy)return;
  setBusy(true);setNotice('');setError('');
  try{const result=await supabase.rpc('review_question',{p_id:r.id,p_expected_updated_at:r.updated_at,p_status:status,p_note:note});if(result.error)throw result.error;setNotice('Статус изменён: '+statusLabels[status]);await Promise.all([refresh(),onChanged()]);}
  catch(e){setError(message(e));}finally{setBusy(false);}
 }
 if(loading)return <Card className="account-surface moderation-card"><p role="status">Проверка прав доступа…</p></Card>;
 if(!allowed)return <Card className="account-surface moderation-card"><h2>Модерация</h2><p role="alert">Раздел доступен только администраторам.</p></Card>;
 const list=rows.filter(r=>(filter==='all'||r.status===filter)&&(section==='all'||r.section===section)&&[r.title,r.answer,r.company].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <><Card className="account-surface moderation-card"><div className="account-title"><ShieldCheck size={24}/><h2>Модерация вопросов</h2></div><p className="muted-text">Проверь техническую корректность, категорию, смысловые дубликаты и конфиденциальность перед публикацией. Исходный банк не изменяется.</p>
 <div className="moderation-counts">{(Object.keys(statusLabels) as QuestionStatus[]).map(s=><button type="button" aria-pressed={filter===s} className={'moderation-stat '+(filter===s?'active':'')} key={s} onClick={()=>setFilter(s)}><strong>{rows.filter(r=>r.status===s).length}</strong><span>{statusLabels[s]}</span></button>)}</div>
 <div className="form-grid-new"><label className="field-new">Статус<select aria-label="Статус модерации" value={filter} onChange={e=>setFilter(e.target.value as QuestionStatus|'all')}><option value="all">Все</option>{Object.entries(statusLabels).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label><label className="field-new">Раздел<select value={section} onChange={e=>setSection(e.target.value)}><option value="all">Все</option>{sections.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label></div>
 <div className="status-actions"><input className="personal-search" aria-label="Поиск модерации" placeholder="Поиск вопросов…" value={query} onChange={e=>setQuery(e.target.value)}/><Button variant="outline" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={15}/>Обновить</Button></div>
 {error&&<p role="alert" className="notice">{error}</p>}{notice&&<p role="status">{notice}</p>}{busy&&<p role="status">Обновление…</p>}{!busy&&!list.length&&<p className="muted-text">В этой подборке нет вопросов.</p>}
 {list.map(r=><ReviewCard key={r.id} row={r} sections={sections} busy={busy} review={review}/>)}</Card><Card className="account-surface moderation-history"><h2>Последние решения</h2>{events.map(e=><div className="moderation-event" key={e.id}><small>{new Date(e.created_at).toLocaleString('ru-RU')}</small><strong>{rows.find(r=>r.id===e.question_id)?.title||e.question_id}</strong><span>{statusLabels[e.from_status]} → {statusLabels[e.to_status]}</span>{e.note&&<p className="preserve-text">{e.note}</p>}</div>)}{!events.length&&<p className="muted-text">Решений пока нет.</p>}</Card></>;
}
