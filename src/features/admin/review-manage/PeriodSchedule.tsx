'use client';

import {useEffect,useState} from 'react';
import {BTN_PRIMARY} from '@/lib/button-styles';
import {fetchSchedules, updateSchedules} from '@/services/review';
import {toDateTimeLocal} from '@/features/review-shared/format';

const labels=['初驗送件','初驗驗收','總驗送件','總驗驗收'];
const stages=['initial','final'] as const;

export function PeriodSchedule({termId,reload}:{termId:string;reload:()=>Promise<void>}) {
  const [values,set]=useState<string[]>([]);
  const [original,remember]=useState<string[]>([]);
  const [message,notify]=useState('');
  const [busy,work]=useState(false);
  useEffect(()=>{
    let active=true;
    fetchSchedules(termId).then(rows=>{
      if(!active)return;
      const times=stages.flatMap(stage=>{
        const row=rows.find(r=>r.round_no===1 && r.stage===stage);
        return [toDateTimeLocal(row?.submission_due_at),toDateTimeLocal(row?.review_due_at)];
      });
      set(times);remember(times);
    }).catch(()=>notify('無法載入時程，請重新整理。'));
    return ()=>{active=false};
  },[termId]);
  async function save(){
    const times=values.map(value=>new Date(value).getTime());
    if(times.length!==4 || times.some((n,i)=>!Number.isFinite(n) || (i>0 && n<=times[i-1]))) {
      notify('請完整填寫四個截止時間，並依序由早至晚排列。');return;
    }
    const now=Date.now();
    const closing=labels.filter((_,i)=>new Date(original[i]).getTime()>now && times[i]<=now);
    if(closing.length && !window.confirm(`儲存後將立即關閉${closing.join('、')}。既有資料會保留，確定儲存？`))return;
    work(true);
    try{
      await updateSchedules(termId,stages.map((stage,i)=>({stage,round_no:1,submission_due_at:new Date(times[i*2]).toISOString(),review_due_at:new Date(times[i*2+1]).toISOString()})),!!closing.length);
      remember(values);await reload();notify('全期時程已更新。');
    }catch(e){notify(e instanceof Error?e.message:'更新失敗');}
    finally{work(false);}
  }
  return <details className="rounded-lg bg-white p-4">
    <summary className="cursor-pointer font-semibold">全期截止時間{original.includes('')?'（尚未設定，請先完成四項時程）':''}</summary>
    <p className="my-3 text-sm">使用裝置當地時間，到達指定分鐘即截止。初驗補驗不受限。</p>
    <div className="mb-4 grid gap-3 md:grid-cols-2">{labels.map((label,i)=><label key={label}>{label}<input type="datetime-local" className="ml-2 rounded border p-2" disabled={busy || !values.length} value={values[i]??''} onChange={e=>set(values.map((v,j)=>j===i?e.target.value:v))}/></label>)}</div>
    <button className={BTN_PRIMARY} disabled={busy || !values.length} onClick={()=>void save()}>儲存全期時程</button><span role="status" className="ml-3">{message}</span>
  </details>;
}
