'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { fetchAuthorJobs, fetchFeedbackItems, updateFeedbackStatus, type FeedbackItemRow, type FeedbackStatus } from '@/services/review';
import { getFinalRevision, saveFinalRevision, uploadRevisionFile, type FinalRevision } from '@/services/workflow';
import { FeedbackItemList } from '@/features/review-author/FeedbackItemList';

const EMPTY: FinalRevision = { sheet: null, slide: null, worksheets: [], note: '', uploaded_at: null };
const SLOTS = [{ kind: 'sheet', label: '教案紙（必填）', accept: '.pdf,.doc,.docx' }, { kind: 'slide', label: '投影片（必填）', accept: '.pdf,.ppt,.pptx,.key' }, { kind: 'worksheet', label: '學習單（選填，可多份）', accept: '.pdf,.doc,.docx' }] as const;

export function FinalRevisionDialog({ label="總驗",planId, title, termId, locked, onClose, onSaved }: { label?:string; planId: string; title: string; termId: string; locked: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const [revision, setRevision] = useState<FinalRevision>(EMPTY);
  const [feedback, setFeedback] = useState<FeedbackItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setLoadFailed(false);
    Promise.all([getFinalRevision(planId), fetchAuthorJobs(termId, 'initial').then(async jobs => {
      const job = jobs.sort((a,b)=>b.round_no-a.round_no).find(item => item.plan_id === planId && item.result_published);
      return job ? fetchFeedbackItems(job.id) : [];
    })]).then(([value, items]) => { if (active) { setRevision(value ?? EMPTY); setFeedback(items); setError(''); } }).catch(err => { if (active) { setLoadFailed(true); setError(err instanceof Error ? err.message : '無法載入修改版'); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [planId, termId, attempt]);
  async function respond(id: string, status: FeedbackStatus, body: string) {
    setWorking(true); setError('');
    try { await updateFeedbackStatus(id, status, body); const jobs = await fetchAuthorJobs(termId, 'initial'); const job = jobs.sort((a,b)=>b.round_no-a.round_no).find(item => item.plan_id === planId); if (job) setFeedback(await fetchFeedbackItems(job.id)); }
    catch (err) { setError(err instanceof Error ? err.message : '回饋更新失敗'); throw err; }
    finally { setWorking(false); }
  }
  async function pick(kind: typeof SLOTS[number]['kind'], files: FileList | null) {
    if (!files?.length) return;
    setWorking(true); setError('');
    try {
      for (const file of Array.from(files)) {
        if (file.size > 20 * 1024 * 1024) throw new Error('每個檔案最大 20 MB');
        const uploaded = await uploadRevisionFile(planId, kind, file);
        setRevision(previous => kind === 'worksheet' ? { ...previous, worksheets: [...previous.worksheets, uploaded] } : { ...previous, [kind]: uploaded });
      }
    } catch (err) { setError(err instanceof Error ? err.message : '檔案上傳失敗，請重試'); }
    finally { setWorking(false); }
  }
  async function save(confirmed = false) {
    if (!revision.sheet || !revision.slide) { setError('教案紙與投影片皆為必填，請先上傳'); return; }
    if (!confirmed && feedback.some(item => !item.is_reference && item.status === 'todo')) { setWarning(true); return; }
    setWorking(true); setError('');
    try { await saveFinalRevision(planId, revision); await onSaved(); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : '儲存修改版失敗'); }
    finally { setWorking(false); }
  }
  return <>
    <Dialog open title={`${label}修改版：${title}`} size="lg" busy={working} onClose={onClose} footer={<><button className={BTN} onClick={onClose} disabled={working}>取消</button><button className={BTN_PRIMARY} disabled={loadFailed || loading || working || !revision.sheet || !revision.slide} onClick={() => void save()}>{working ? '處理中…' : '儲存修改版'}</button></>}>
      {loading ? <p role="status">正在載入修改版…</p> : loadFailed ? <button className={BTN} onClick={() => setAttempt(value => value + 1)}>重新載入</button> : <div className="space-y-5 text-[15px]">
        {locked && <p className="rounded-lg bg-black-100 p-3 text-black-700">教案組已鎖定檔案上傳；仍可更新回饋處理狀態與修改說明。</p>}
        <section><h3 className="mb-3 font-semibold">初驗回饋與處理狀態</h3><FeedbackItemList items={feedback} working={working} onRespond={respond} /></section>
        <section className="space-y-3"><h3 className="font-semibold">{label}檔案</h3><p className="text-[13px] text-black-500">請確認教案紙與投影片為本輪版本。每個檔案最大 20 MB，學習單與教案紙一起判定。</p>
          {SLOTS.map(slot => {
            const files = slot.kind === 'worksheet' ? revision.worksheets : revision[slot.kind] ? [revision[slot.kind]!] : [];
            return <div key={slot.kind} className="rounded-lg border border-black-200 p-4"><div className="mb-2 flex items-center justify-between gap-3"><label className="font-medium">{slot.label}<input type="file" aria-label={slot.label} accept={slot.accept} multiple={slot.kind === 'worksheet'} disabled={working || locked} onChange={event => { void pick(slot.kind, event.target.files); event.target.value = ''; }} className="mt-2 block w-full text-[14px] file:mr-3 file:rounded file:border file:border-black-200 file:bg-white file:px-3 file:py-1 disabled:opacity-50" /></label></div>
              {files.map(file => <div key={file.id} className="mt-2 flex items-center gap-2 text-[14px]"><a href={file.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 break-all text-primary-900 underline">{file.name}</a><span className="shrink-0 text-[12px] text-black-500">{(file.size / 1024 / 1024).toFixed(1)} MB</span><button type="button" aria-label={`移除 ${file.name}`} className="px-2 text-black-500" disabled={working || locked} onClick={() => setRevision(previous => slot.kind === 'worksheet' ? { ...previous, worksheets: previous.worksheets.filter(item => item.id !== file.id) } : { ...previous, [slot.kind]: null })}>×</button></div>)}
            </div>;
          })}
        </section>
        <label className="block font-medium">修改說明（選填）<textarea value={revision.note} maxLength={10000} onChange={event => setRevision({ ...revision, note: event.target.value })} disabled={working} className="mt-2 min-h-24 w-full rounded-lg border border-black-200 p-3 text-[14px]" placeholder="說明本次修正的重點" /></label>
        <p className="text-[13px] text-black-500">家長送出{label}前可繼續更新。送出後會保留本輪的檔案、學習單與修改說明。</p>
      </div>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}
    </Dialog>
    <Dialog open={warning} title="仍有待處理的初驗回饋" onClose={() => setWarning(false)} size="sm" footer={<><button className={BTN} onClick={() => setWarning(false)}>返回修改</button><button className={BTN_PRIMARY} disabled={working} onClick={() => { setWarning(false); void save(true); }}>先儲存修改版</button></>}><p className="text-[15px]">可以先儲存修改版，之後再更新回饋處理狀態。家長送出總驗前請再核對。</p></Dialog>
  </>;
}
