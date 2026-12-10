import type { StudyState, Question } from '@/types';
export const STUDY_KEY = 'java-middle-study-v2';
export const NOTEBOOK_KEY = 'java-middle-mock-interview-notebook-v1';
const empty = (): StudyState => ({version:2, topics:{}, history:[], last:null, theme:'light'});
export function readStudy(): {state: StudyState; available: boolean} {
  try {
    const raw = JSON.parse(localStorage.getItem(STUDY_KEY) || 'null');
    if (!raw) return {state:empty(),available:true};
    if (raw.version !== 2 || !raw.topics || typeof raw.topics !== 'object' || Array.isArray(raw.topics) || !Array.isArray(raw.history)) return {state:empty(),available:false};
    return {state:raw as StudyState,available:true};
  } catch { return {state:empty(),available:false}; }
}
export function legacyUrl(section = 'home', question?: string) {
  const params = new URLSearchParams({section});
  if (question) params.set('question',question);
  return './legacy.html#' + params.toString();
}
export function summarize(items: Question[], state: StudyState) {
  return {total:items.length, known:items.filter(q=>state.topics[q.id]?.status==='known').length, weak:items.filter(q=>['weak','learning'].includes(state.topics[q.id]?.status || '')).length};
}
