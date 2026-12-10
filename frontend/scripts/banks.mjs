import vm from 'node:vm';
import {load} from 'cheerio';
export function extractBanks(html){
  const $=load(html);
  const scripts=$('script').toArray().map(n=>$(n).text());
  const first=scripts.find(s=>s.includes('const qs=')&&s.includes('const cards='));
  const second=scripts.find(s=>s.includes('const quizBank=')&&s.includes('const mqFlashStart='));
  function slice(s,a,b){const i=s?.indexOf(a)??-1,j=s?.indexOf(b,i+1)??-1;if(i<0||j<0)throw Error('Missing bank marker: '+a);return s.slice(i,j);}
  const source=slice(first,'const qs=','// Самостоятельные разделы собеседований')+
    slice(second,'const qSections=','let quizRun=null')+
    slice(second,'const mqFlashStart=','let flashIndex=')+
    ';JSON.stringify({quiz:quizBank,cards,mqFlashStart})';
  const bank=JSON.parse(vm.runInNewContext(source,Object.create(null),{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}}));
  if(!bank.quiz.length||!bank.cards.length||bank.quiz.some((x,i)=>x.id!=='q'+i||!Array.isArray(x.q[1])||!Number.isInteger(x.q[2])||x.q[2]<0||x.q[2]>=x.q[1].length)||bank.cards.some(x=>x.length!==2))throw Error('Invalid study bank');
  return bank;
}
