import {useEffect,useState,useCallback} from 'react';
import fallback from '@/generated/banks.json';
import type {QuizQuestion} from './session';
import {supabase} from './supabase';
export type TrainingBanks={quiz:QuizQuestion[];cards:string[][];mqFlashStart:number};
export function useTrainingBanks(){
 const [banks,setBanks]=useState<TrainingBanks|null>(supabase?null:fallback as TrainingBanks);
 const [error,setError]=useState('');
 const refresh=useCallback(async()=>{
   if(!supabase)return;
   setError('');
   try{
     const r=await supabase.from('study_banks').select('payload').eq('id','main').single();
     if(r.error)throw r.error;
     const b=r.data.payload as TrainingBanks;
     if(!Array.isArray(b.quiz)||!Array.isArray(b.cards)||!Number.isInteger(b.mqFlashStart))throw Error('Некорректный банк тренировок');
     setBanks(b);
   }catch(e){setError('Не удалось загрузить тесты и карточки. '+(e instanceof Error?e.message:''));}
 },[]);
 useEffect(()=>{void refresh();},[refresh]);
 return {banks,error,refresh};
}
