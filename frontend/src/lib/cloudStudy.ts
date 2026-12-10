import {useCallback,useEffect,useRef,useState} from 'react';
import type {StudyState} from '@/types';
import {supabase} from './supabase';
import {emptyStudy} from './study';
import {message} from './personal';
type Patch=Record<string,unknown>;
type Operation={id:string;order:string;patch:Patch};
const buckets=['topics','quiz','flash'] as const;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function delta(before:StudyState,after:StudyState,replace=false):Patch {
 if(replace)return {replace:after};
 const patch:Patch={};
 for(const k of buckets){
   const a=before[k]||{},b=after[k]||{},diff:Record<string,unknown>={};
   for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
     if(same(a[id],b[id]))continue;
     if(!(id in b))diff[id]=null;
     else if(k==='topics'){
       const prev=(a[id]||{}) as Record<string,unknown>,next=b[id] as Record<string,unknown>;
       diff[id]=Object.fromEntries(Object.entries(next).filter(([field,v])=>!same(prev[field],v)));
     }else diff[id]=b[id];
   }
   if(Object.keys(diff).length)patch[k]=diff;
 }
 for(const k of ['theme','last'] as const)if(!same(before[k],after[k]))patch[k]=after[k]??null;
 if(!same(before.history,after.history)){
   const last=after.history.at(-1);
   if(last&&same([...before.history,last].slice(-200),after.history))patch.append=[last];
   else return {replace:after};
 }
 return patch;
}
export function applyDelta(state:StudyState,patch:Patch):StudyState{
 if(patch.replace)return patch.replace as StudyState;
 const next={...state};
 for(const k of buckets){
   if(!patch[k])continue;
   const map:Record<string,unknown>={...state[k]};
   for(const [id,value] of Object.entries(patch[k] as Record<string,unknown>)){
     if(value===null)delete map[id];
     else map[id]=k==='topics'?{...(map[id] as object||{}),...(value as object)}:value;
   }
   Object.assign(next,{[k]:map});
 }
 if('last' in patch)next.last=patch.last as string|null;
 if('theme' in patch)next.theme=patch.theme as StudyState['theme'];
 if(patch.append)next.history=[...state.history,...patch.append as StudyState['history']].slice(-200);
 return next;
}
export function useCloudStudy(owner?:string){
 const [state,setState]=useState(emptyStudy),[ready,setReady]=useState(!owner),[pending,setPending]=useState(0),[error,setError]=useState('');
 const current=useRef(state),queue=useRef<Operation[]>([]),busy=useRef(false),active=useRef(false),loaded=useRef(false),seq=useRef(0);
 const prefix='javabloom-cloud-outbox:'+owner+':';
 const publish=(s:StudyState)=>{current.current=s;if(active.current)setState(s);};
 const flush=useCallback(async()=>{
   if(!owner||!supabase||!active.current||busy.current||!loaded.current)return;
   busy.current=true;setError('');
   try{
     while(queue.current.length&&active.current){
       const op=queue.current[0];
       const result=await supabase.rpc('apply_study_patch',{p_owner:owner,p_operation:op.id,p_patch:op.patch});
       if(result.error)throw result.error;
       localStorage.removeItem(prefix+op.id);
       queue.current.shift();
       if(active.current){publish(queue.current.reduce((s,o)=>applyDelta(s,o.patch),result.data as StudyState));setPending(queue.current.length);}
     }
   }catch(e){if(active.current)setError('Прогресс пока не отправлен в облако: '+message(e));}
   finally{busy.current=false;}
 },[owner,prefix]);
 const refresh=useCallback(async()=>{
   if(!owner||!supabase||!active.current||busy.current)return;
   if(loaded.current&&queue.current.length){await flush();return;}
   busy.current=true;
   try{
     const result=await supabase.from('study_progress').select('state').eq('user_id',owner).maybeSingle();
     if(result.error)throw result.error;
     if(!active.current)return;
     if(!loaded.current){
       queue.current=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k)!) as Operation).sort((a,b)=>a.order.localeCompare(b.order));
     }
     loaded.current=true;
     publish(queue.current.reduce((s,o)=>applyDelta(s,o.patch),(result.data?.state||emptyStudy()) as StudyState));
     setPending(queue.current.length);setReady(true);setError('');
   }catch(e){if(active.current)setError('Не удалось загрузить прогресс: '+message(e));}
   finally{busy.current=false;}
   if(active.current&&loaded.current&&queue.current.length)void flush();
 },[owner,prefix,flush]);
 useEffect(()=>{
   active.current=true;
   if(owner){void refresh();window.addEventListener('focus',refresh);window.addEventListener('online',refresh);}
   return()=>{active.current=false;window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};
 },[owner,refresh]);
 function save(fn:(s:StudyState)=>StudyState,replace=false){
   if(!loaded.current||!owner){setError('Сначала загрузи облачный прогресс.');return false;}
   try{
     const before=current.current,after=fn(before),patch=delta(before,after,replace);
     if(!Object.keys(patch).length)return true;
     const id=crypto.randomUUID(),op={id,order:String(Date.now()).padStart(15,'0')+'-'+String(++seq.current).padStart(8,'0')+'-'+id,patch};
     localStorage.setItem(prefix+id,JSON.stringify(op));queue.current.push(op);
     publish(after);setPending(queue.current.length);void flush();return true;
   }catch(e){setError('Не удалось подготовить сохранение: '+message(e));return false;}
 }
 return {state,ready,pending,error,refresh,save};
}
