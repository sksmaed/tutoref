'use client';

import {useCallback,useEffect,useState} from 'react';
import {CycleTabs,useReviewNumber} from '@/features/review-shared/ReviewPeriod';
import {Dialog} from '@/components/ui/Dialog';
import {BTN,BTN_PRIMARY} from '@/lib/button-styles';
import {remedialRounds,type RemedialItem} from '@/services/review';
import {publishWorkflowAnnouncement,previewAnnouncementRecipients,type WorkflowAnnouncement} from '@/services/workflow';
import {WorkflowAssignments} from '../assignments/WorkflowAssignments';
import {WorkflowResults} from '../results/WorkflowResults';

export function RemedialPanel({termId,refresh}:{termId:string;refresh:object}) {
  const [items,setItems]=useState<RemedialItem[]>([]);
  const number=useReviewNumber();
  const [error,fail]=useState('');
  const [busy,work]=useState(false);
  const [preview,setPreview]=useState<{tasks:boolean;key:string}|null>(null);
  const reload=useCallback(async()=>{
    try { setItems(await remedialRounds(termId)); fail(''); }
    catch(e){fail(e instanceof Error?e.message:'補驗清單載入失敗');}
  },[termId]);
  useEffect(()=>{void reload();},[reload,refresh]);
  const rows=items.filter(item=>item.round_no===number);
  const assigned=rows.some(item=>item.assigned);
  const [custom,setCustom]=useState<{title:string;body:string}|null>(null);
  const title=`第 ${number} 輪初驗補驗・${preview?.tasks?'開放任務':'結果公告'}`;
  const body=preview?.tasks?'請至我的驗收任務完成補驗。本輪不設截止時間。':'請至教案頁查看本輪結果及回饋。如有疑問，請聯絡教案組。';
  const [recipients,setRecipients]=useState<string[]|null>(null);
  const [previewError,setPreviewError]=useState('');
  const message=useCallback((tasks:boolean): WorkflowAnnouncement=>({
    term_id:termId,stage:'initial',round_no:number,title:custom?.title??title,body:custom?.body??body,
    announcement_type:tasks?'open_assignment':'publish_initial_result',
    audience:tasks?'reviewer':'author',audience_roles:tasks?['reviewer']:['writer','parent'],
    audience_families:[],open_assignments:tasks,open_results:!tasks,send_email:true
  }),[termId,number,custom,title,body]);
  function startPreview(tasks:boolean){
    setCustom(null);setRecipients(null);setPreviewError('');
    setPreview({tasks,key:crypto.randomUUID()});
    previewAnnouncementRecipients(message(tasks)).then(rows=>setRecipients(rows.map(r=>r.name||r.email)))
      .catch(()=>setPreviewError('無法取得收件人，請關閉後再試。'));
  }
  async function publish(){
    if(!preview)return;
    work(true);
    try {
      await publishWorkflowAnnouncement(message(preview.tasks),preview.key);
      setPreview(null);await reload();
    }catch(e){fail(e instanceof Error?e.message:'發布失敗');}
    finally{work(false);}
  }
  return <>
    <CycleTabs numbers={items.map(i=>i.round_no)}/>
    {number>1 && <section className="space-y-4 rounded-lg border border-black-200 bg-white p-4">
    <h2 className="font-semibold">第 {number} 輪初驗補驗・不設截止時間</h2>
    <button className={BTN} onClick={()=>void reload()}>更新進度</button>
    {error && <p role="alert">{error}</p>}
    {rows.map(i=><p key={i.id}>{i.tp_name}・{i.state==='draft'?'待家長送件':i.state==='closed'?'已公告':'已送件'}</p>)}
    {rows.some(i=>i.state!=='draft') && <div key={number} className="space-y-4">
      <h3>分配與進度</h3><WorkflowAssignments termId={termId} round="initial" number={number} published={assigned} onChanged={reload} onPublish={()=>startPreview(true)}/>
      {assigned && <><h3>本輪結果</h3><WorkflowResults termId={termId} round="initial" number={number} onChanged={reload} onPublish={()=>startPreview(false)}/></>}
    </div>}
    <Dialog open={!!preview} title={title} busy={busy} onClose={()=>setPreview(null)} footer={<button className={BTN_PRIMARY} disabled={busy || !recipients?.length || !(custom?.title??title).trim() || !(custom?.body??body).trim()} onClick={()=>void publish()}>發布並寄送 Email</button>}><p>收件人為{preview?.tasks?'本輪被指派的驗收者':'本輪教案的撰寫者及對應家長'}。</p><p role="status">{previewError || (recipients ? recipients.length ? recipients.join('、') : '無有效收件人' : '正在核對收件人…')}</p><label>公告標題<input className="my-2 w-full rounded border p-2" maxLength={255} value={custom?.title??title} onChange={e=>setCustom({title:e.target.value,body:custom?.body??body})}/></label><label>公告內容<textarea rows={5} className="my-2 w-full rounded border p-2" value={custom?.body??body} onChange={e=>setCustom({title:custom?.title??title,body:e.target.value})}/></label>{error && <p role="alert">{error}</p>}</Dialog>
  </section>}</>;
}
