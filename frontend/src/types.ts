export type TopicStatus = 'known' | 'weak' | 'learning' | '';
export interface TopicProgress { status?: TopicStatus; star?: boolean; note?: string; updated?: number; reviewed?: number; mockAnswer?: string; [key:string]:unknown; }
export interface StudyState { version: 2; topics: Record<string, TopicProgress>; history: {kind?: string; topic?: string; result?: string; at?:string}[]; theme?: 'light'|'dark'; last?: string | null; quiz?: Record<string,unknown>; flash?: Record<string,unknown>; [key:string]:unknown; }
export interface Question { id: string; section: string; title: string; text: string; html: string; chapter: string; personal?:boolean; }
export interface Section { id: string; label: string; title: string; description: string; items: Question[]; extras: string[]; }
