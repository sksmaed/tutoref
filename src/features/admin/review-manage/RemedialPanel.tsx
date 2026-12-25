'use client';

import {useCallback,useEffect,useState} from 'react';
import {Dialog} from '@/components/ui/Dialog';
import {BTN,BTN_PRIMARY} from '@/lib/button-styles';
import {remedialRounds,type RemedialItem} from '@/services/review';
import {publishWorkflowAnnouncement} from '@/services/workflow';
import {WorkflowAssignments} from '../assignments/WorkflowAssignments';
import {WorkflowResults} from '../results/WorkflowResults';

export function RemedialPanel({termId}:{termId:string}) {
  const [items,setItems]=useState<RemedialItem[]>([]);
  const [number,choose]=useState(2);
  const [error,fail]=useState('');
  const [busy,work]=useState(false);
  const [preview,setPreview]=useState<{tasks:boolean;key:string}|null>(null);
  const reload=useCallback(async()=>{
    try { setItems(await remedialRounds(termId)); fail(''); }
    catch(e){fail(e instanceof Error?e.message:'補驗清單載入失敗');}
  },[termId]);
  useEffect(()=>{void reload();},[reload]);
  const rows=items.filter(item=>item.round_no===number);
  const assigned=rows.some(item=>item.assigned);
  const title=`第 ${number} 輪初驗補驗・${preview?.tasks?'開放任務':'結果公告'}`;
  const body=preview?.tasks?'請至我的驗收任務完成補驗。本輪不設截止時間。':'請至教案頁查看本輪結果及回饋。如有疑問，請聯絡教案組。';
  async function publish(){
    if(!preview)return;
    work(true);
    try {
      await publishWorkflowAnnouncement({term_id:termId,stage:'initial',round_no:number,title,body,
        announcement_type:preview.tasks?'open_assignment':'publish_initial_result',
        audience:preview.tasks?'reviewer':'author',audience_roles:preview.tasks?['reviewer']:['writer','parent'],
        audience_families:[],open_assignments:preview.tasks,open_results:!preview.tasks,send_email:true},preview.key);
      setPreview(null);await reload();
    }catch(e){fail(e instanceof Error?e.message:'發布失敗');}
    finally{work(false);}
  }
  return <details className="space-y-4 rounded-lg border border-black-200 bg-white p-4" onToggle={event=>{if(event.currentTarget.open)void reload()}}>
    <summary className="cursor-pointer font-semibold">初驗補驗・各輪紀錄與管理</summary>
    <p>在來源輪的結果旁加入教案。每輪獨立送件，不設截止時間。</p>
    <div className="flex gap-2">{Array.from(new Set(items.map(i=>i.round_no))).sort((a,b)=>a-b).map(n=><button key={n} className={n===number?BTN_PRIMARY:BTN} onClick={()=>choose(n)}>第 {n} 輪</button>)}<button className={BTN} onClick={()=>void reload()}>更新進度</button></div>
    {error && <p role="alert">{error}</p>}
    {rows.map(i=><p key={i.id}>{i.tp_name}・{i.state==='draft'?'待家長送件':i.state==='closed'?'已公告':'已送件'}</p>)}
    {rows.some(i=>i.state!=='draft') && <div key={number} className="space-y-4">
      <h3>分配與進度</h3><WorkflowAssignments termId={termId} round="initial" number={number} published={assigned} onChanged={reload} onPublish={()=>setPreview({tasks:true,key:crypto.randomUUID()})}/>
      {assigned && <><h3>本輪結果</h3><WorkflowResults termId={termId} round="initial" number={number} onChanged={reload} onPublish={()=>setPreview({tasks:false,key:crypto.randomUUID()})}/></>}
    </div>}
    <Dialog open={!!preview} title={title} busy={busy} onClose={()=>setPreview(null)} footer={<button className={BTN_PRIMARY} disabled={busy} onClick={()=>void publish()}>發布並寄送 Email</button>}><p>收件人為{preview?.tasks?'本輪被指派的驗收者':'本輪教案的撰寫者及對應家長'}。</p><p>{body}</p>{error && <p role="alert">{error}</p>}</Dialog>
  </details>;
}
