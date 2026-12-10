import type {Question,StudyState} from '@/types';
export type QuizQuestion={id:string;section:string;mqKind?:string;q:[string,string[],number,string]};
export type QuizAnswer={id:string;ok:boolean;choice:number;at:number};
export const shuffle=<T,>(input:T[])=>{const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export const due=(q:Question,s:StudyState)=>{const p=s.topics[q.id];return !!p&&(p.status==='weak'||p.status==='learning'||(p.status==='known'&&Date.now()-(p.reviewed||0)>7*864e5));};
export const quizPool=(bank:QuizQuestion[],scope:string,s:StudyState)=>bank.filter(x=>scope==='all'||(scope==='wrong'?!!s.quiz?.[x.id]&&(s.quiz[x.id] as QuizAnswer).ok===false:scope==='kafka'||scope==='rabbit'?x.mqKind===scope||x.mqKind==='both':x.section===scope));
export const mockPool=(items:Question[],scope:string,s:StudyState)=>items.filter(q=>scope==='all'? !['liveCoding','systemDesign','codeReview'].includes(q.section):scope==='due'?due(q,s):scope==='star'?s.topics[q.id]?.star:scope==='new'?!s.topics[q.id]?.status:q.section===scope);
export function history(s:StudyState,kind:string,topic:string,result:string,extra:Record<string,unknown>={}):StudyState{return {...s,history:[...s.history,{kind,topic,result,at:new Date().toISOString(),...extra}].slice(-200)};}
export function download(data:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
