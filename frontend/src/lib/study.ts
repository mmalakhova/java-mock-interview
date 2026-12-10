import type { StudyState, Question, TopicProgress } from '@/types';
export const STUDY_KEY = 'java-middle-study-v2';
export const NOTEBOOK_KEY = 'java-middle-mock-interview-notebook-v1';
export const scopedKey=(key:string,owner?:string)=>owner?key+':user:'+owner:key;
export const emptyStudy = (): StudyState => ({version:2, topics:{}, quiz:{}, flash:{}, history:[], last:null, theme:'light'});
export function readStudy(owner?:string): {state: StudyState; available: boolean} {
  try {
    const raw = JSON.parse(localStorage.getItem(scopedKey(STUDY_KEY,owner)) || 'null');
    if (!raw) return {state:emptyStudy(),available:true};
    if (raw.version !== 2 || !raw.topics || typeof raw.topics !== 'object' || Array.isArray(raw.topics) || !Array.isArray(raw.history)) return {state:emptyStudy(),available:false};
    return {state:{...emptyStudy(),...raw} as StudyState,available:true};
  } catch { return {state:emptyStudy(),available:false}; }
}
// Merge into the newest stored snapshot. Never overwrite an unreadable backup.
export function mutateStudy(fn:(state:StudyState)=>StudyState,owner?:string) {
  const current=readStudy(owner);
  if(!current.available) throw new Error('Хранилище недоступно или повреждено.');
  const next=fn(current.state);
  localStorage.setItem(scopedKey(STUDY_KEY,owner),JSON.stringify(next));
  return {state:next,available:true};
}
export function patchTopic(id:string,patch:Partial<TopicProgress>,owner?:string) {
  return mutateStudy(state=>({...state,topics:{...state.topics,[id]:{...state.topics[id],...patch,updated:Date.now()}}}),owner);
}
export function legacyUrl(section = 'home', question?: string, scope?:string) {
  const params = new URLSearchParams({section});
  if (question) params.set('question',question);
  if(scope) params.set('scope',scope);
  return './legacy.html#' + params.toString();
}
export function sectionUrl(section:string,question?:string) {
  const p=new URLSearchParams({section});
  if(question)p.set('question',question);
  return '#'+p.toString();
}
export function summarize(items: Question[], state: StudyState) {
  return {total:items.length, known:items.filter(q=>state.topics[q.id]?.status==='known').length, weak:items.filter(q=>['weak','learning'].includes(state.topics[q.id]?.status || '')).length};
}
