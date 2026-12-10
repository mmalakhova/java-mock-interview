import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from './supabase';
import type {Question} from '@/types';
export type PersonalDraft={section:string;title:string;answer:string;company:string;difficulty:string};
export type PersonalRow=PersonalDraft&{id:string;user_id:string;created_at:string;updated_at:string};
export const difficultyOptions=['Не отмечена','Junior','Middle','Middle+','Senior'];
export const personalId=(id:string)=>'personal-'+id;
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function toQuestion(row:PersonalRow):Question {
  return {id:personalId(row.id),section:row.section,title:row.title,chapter:row.section==='mq'?'Мои вопросы':'',personal:true,text:[row.answer,row.company,row.difficulty].join(' '),html:'<div class="preserve-text">'+escapeHtml(row.answer||'Ответ пока не добавлен. Дополнить его можно в разделе «Мои вопросы».')+'</div>'};
}
const fields='id,user_id,section,title,answer,company,difficulty,created_at,updated_at';
export function usePersonal(owner?:string){
  const [rows,setRows]=useState<PersonalRow[]>([]),[loading,setLoading]=useState(!!owner),[error,setError]=useState('');
  const request=useRef(0);
  const refresh=useCallback(async()=>{
    if(!supabase||!owner)return;
    const seq=++request.current;setLoading(true);setError('');
    try{
      const data:PersonalRow[]=[];
      for(let offset=0;;offset+=500){
        const result=await supabase.from('personal_questions').select(fields).eq('user_id',owner).order('id').range(offset,offset+499);
        if(result.error)throw result.error;
        const batch=(result.data||[]) as PersonalRow[];
        data.push(...batch.filter(r=>r.user_id===owner));
        if(batch.length<500)break;
      }
      if(seq===request.current)setRows(data.sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id)));
    }catch(e){if(seq===request.current)setError('Не удалось загрузить вопросы: '+message(e));}
    finally{if(seq===request.current)setLoading(false);}
  },[owner]);
  useEffect(()=>{
    if(!owner)return;
    void refresh();
    const onVisible=()=>{if(document.visibilityState==='visible')void refresh();};
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',onVisible);
    return()=>{request.current++;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',onVisible);};
  },[owner,refresh]);
  async function save(draft:PersonalDraft,existing?:PersonalRow){
    if(!supabase||!owner)throw Error('Сначала войди в аккаунт.');
    const payload={section:draft.section,title:draft.title.trim(),answer:draft.answer,company:draft.company.trim(),difficulty:draft.difficulty};
    if(!payload.title)throw Error('Введите вопрос.');
    const q=existing?supabase.from('personal_questions').update(payload).eq('id',existing.id).eq('user_id',owner).eq('updated_at',existing.updated_at):supabase.from('personal_questions').insert({...payload,user_id:owner});
    const result=await q.select(fields).maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)throw Error('Запись была изменена на другом устройстве. Обнови список.');
    const row=result.data as PersonalRow;
    if(row.user_id!==owner)throw Error('Ошибка владельца записи.');
    setRows(prev=>[...prev.filter(r=>r.id!==row.id),row].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id)));
    await refresh();
    return row;
  }
  async function remove(row:PersonalRow){
    if(!supabase||!owner)throw Error('Сначала войди в аккаунт.');
    const result=await supabase.from('personal_questions').delete().eq('id',row.id).eq('user_id',owner).eq('updated_at',row.updated_at).select('id').maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)throw Error('Запись уже удалена или изменена на другом устройстве.');
    setRows(prev=>prev.filter(r=>r.id!==row.id));
    await refresh();
  }
  return {rows,loading,error,refresh,save,remove};
}
export function message(e:unknown){return e&&typeof e==='object'&&'message' in e?String(e.message):String(e);}
