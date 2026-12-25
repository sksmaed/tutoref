'use client';

import {useState} from 'react';
import {fetchFeedbackItems,type FeedbackItemRow,type FamilyPlan} from '@/services/review';

export function PublicHistory({plan}:{plan:FamilyPlan}) {
  const [items,set]=useState<Record<string,FeedbackItemRow[]>>({});
  const [error,fail]=useState('');
  async function load(id:string){
    try{
      const rows=await fetchFeedbackItems(id);
      set(previous=>({...previous,[id]:rows}));
      fail('');
    }catch(e){fail(e instanceof Error?e.message:'無法讀取回饋');}
  }
  return <>{plan.public_rounds?.map(entry=><details key={entry.id} className="mt-2 whitespace-normal text-sm" onToggle={e=>{if(e.currentTarget.open)void load(entry.id)}}>
    <summary className="cursor-pointer text-primary-900">初驗第 {entry.number} 輪・{entry.result==='passed'?'通過':entry.result==='remedial'?'補驗':'結果待核實'}・查看回饋</summary>
    {entry.sheet && <a className="underline" href={entry.sheet} target="_blank" rel="noopener noreferrer">該輪送件教案紙</a>}
    {items[entry.id]?.map(row=><p key={row.id} className="my-2 max-w-md rounded-lg bg-black-100 p-3">{row.reviewer_label}・{row.criterion}<br/>{row.body}</p>)}
    {items[entry.id]?.length===0 && <p>本輪沒有公開回饋。</p>}
    {error && <p role="alert">{error}</p>}
  </details>)}</>;
}
