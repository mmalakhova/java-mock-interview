import {useCallback,useEffect,useRef,useState} from 'react';
import DOMPurify from 'dompurify';
import {supabase} from './supabase';
import type {Question} from '@/types';
export type PersonalDraft={section:string;title:string;answer:string;company:string;difficulty:string;chapter:string};
export type PersonalRow=PersonalDraft&{id:string;author_id:string|null;source:'original'|'community';status:QuestionStatus;moderation_note:string;position:number;created_at:string;updated_at:string};
export type QuestionStatus='pending'|'published'|'changes_requested'|'rejected'|'archived';
export const statusLabels:Record<QuestionStatus,string>={pending:'На модерации',published:'Опубликован',changes_requested:'На доработке',rejected:'Отклонён',archived:'В архиве'};
export const difficultyOptions=['Не отмечена','Junior','Middle','Middle+','Senior'];
export const personalId=(id:string)=>id;
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function toQuestion(row:PersonalRow):Question {
  const html=row.source==='original'?DOMPurify.sanitize(row.answer,{USE_PROFILES:{html:true},FORBID_TAGS:['style','form','input','button','iframe','object','embed'],FORBID_ATTR:['style','id','name']}):'<div class="preserve-text">'+escapeHtml(row.answer||'Ответ пока не добавлен.')+'</div>';
  const parsed=new DOMParser().parseFromString(html,'text/html');
  return {id:row.id,section:row.section,title:row.title,chapter:row.chapter,text:[parsed.body.textContent,row.company,row.difficulty].join(' '),html,personal:row.source==='community'};
}
export const fields='id,author_id,section,title,answer,company,difficulty,chapter,position,source,status,moderation_note,created_at,updated_at';
export function usePersonal(owner?:string){
  const [rows,setRows]=useState<PersonalRow[]>([]),[loading,setLoading]=useState(!!supabase),[error,setError]=useState('');
  const request=useRef(0);
  const refresh=useCallback(async()=>{
    if(!supabase)return;
    const seq=++request.current;setLoading(true);setError('');
    try{
      const data:PersonalRow[]=[];
      for(let offset=0;;offset+=500){
        const result=await supabase.from('questions').select(fields).or(owner?'status.eq.published,author_id.eq.'+owner:'status.eq.published').order('position').order('id').range(offset,offset+499);
        if(result.error)throw result.error;
        const batch=(result.data||[]) as PersonalRow[];
        data.push(...batch.filter(r=>r.status==='published'||r.author_id===owner));
        if(batch.length<500)break;
      }
      if(seq===request.current)setRows(data);
    }catch(e){if(seq===request.current)setError('Не удалось загрузить общий каталог: '+message(e));}
    finally{if(seq===request.current)setLoading(false);}
  },[owner]);
  useEffect(()=>{
    if(!supabase)return;
    void refresh();
    const onVisible=()=>{if(document.visibilityState==='visible')void refresh();};
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',onVisible);
    return()=>{request.current++;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',onVisible);};
  },[refresh]);
  async function save(draft:PersonalDraft,existing?:PersonalRow){
    if(!supabase||!owner)throw Error('Сначала войди в аккаунт.');
    const payload={section:draft.section,title:draft.title.trim(),answer:draft.answer,company:draft.company.trim(),difficulty:draft.difficulty,chapter:draft.chapter};
    if(!payload.title)throw Error('Введите вопрос.');
    const q=existing?supabase.from('questions').update(payload).eq('id',existing.id).eq('author_id',owner).eq('updated_at',existing.updated_at):supabase.from('questions').insert(payload);
    const result=await q.select(fields).maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)throw Error('Запись была изменена на другом устройстве. Обнови список.');
    const row=result.data as PersonalRow;
    if(row.author_id!==owner)throw Error('Ошибка владельца записи.');
    setRows(prev=>[...prev.filter(r=>r.id!==row.id),row].sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id)));
    await refresh();
    return row;
  }
  async function remove(row:PersonalRow){
    if(!supabase||!owner)throw Error('Сначала войди в аккаунт.');
    const result=await supabase.from('questions').delete().eq('id',row.id).eq('author_id',owner).eq('updated_at',row.updated_at).select('id').maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)throw Error('Запись уже удалена или изменена на другом устройстве.');
    setRows(prev=>prev.filter(r=>r.id!==row.id));
    await refresh();
  }
  return {rows,loading,error,refresh,save,remove};
}
export function message(e:unknown){return e&&typeof e==='object'&&'message' in e?String(e.message):String(e);}
