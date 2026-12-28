'use client';

import {useCallback,useEffect,useState} from 'react';
import {useTermContext} from '@/features/review-shared/useTermContext';
import {announcementDelivery,type Delivery} from '@/services/review';
import {BTN,BTN_PRIMARY} from '@/lib/button-styles';

export function DeliveryPanel({id}:{id:string}) {
  const {can}=useTermContext();
  const allowed=can('review.manage');
  const [report,set]=useState<Delivery|null>(null);
  const [busy,work]=useState(false);
  const [notice,message]=useState('');
  const load=useCallback(async(retry=false)=>{
    work(true);
    try{
      if(retry)await announcementDelivery(id,true);
      set(await announcementDelivery(id));
      message(retry?'已要求重試仍有資格的失敗收件人，請稍後更新狀態。':'');
    }catch(e){message(e instanceof Error?e.message:'無法取得寄送結果');}
    finally{work(false);}
  },[id]);
  useEffect(()=>{if(allowed)void load();},[allowed,load]);
  if(!allowed)return null;
  return <section className="mt-6 space-y-3 border-t border-black-200 pt-4">
    <h2 className="font-semibold">Email 寄送紀錄</h2>
    {report && <>
      <p>成功 {report.sent}・處理中 {report.pending}・失敗 {report.failed.length}</p>
      {report.history.map(row=><p key={row.at} className="text-sm text-black-700">{new Date(row.at).toLocaleString()}・{row.retry?'手動重試':'首次寄送'} {row.sent+row.failed} 人・成功 {row.sent}・失敗 {row.failed}</p>)}
      <ul>{report.failed.map(row=><li className="break-words text-status-alert" key={row.email}>{row.email}・{row.reason}</li>)}</ul>
      {!!report.failed.length && <button className={BTN_PRIMARY} disabled={busy} onClick={()=>void load(true)}>重試失敗的 {report.failed.length} 位</button>}
    </>}
    <button className={BTN} disabled={busy} onClick={()=>void load()}>更新狀態</button>
    <p role="status">{notice}</p>
  </section>;
}
