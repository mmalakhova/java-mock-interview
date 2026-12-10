export type TopicStatus = 'known' | 'weak' | 'learning' | '';
export interface TopicProgress { status?: TopicStatus; star?: boolean; note?: string; }
export interface StudyState { version: 2; topics: Record<string, TopicProgress>; history: {kind?: string; topic?: string; result?: string}[]; theme?: 'light'|'dark'; last?: string | null; }
export interface Question { id: string; section: string; title: string; text: string; }
export interface Section { id: string; label: string; items: Question[]; }
