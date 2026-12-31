'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import { PageHead } from '@/components/layout/PageHead';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { fetchReviewWorkspace, saveFinalDraft, saveInitialDraft, submitFinalRecord, submitInitialReview, type InitialReviewPayload, type FinalRecordPayload, type ReviewWorkspace as Workspace } from '@/services/review';
import { ReviewWorkspace } from './ReviewWorkspace';
import { EMPTY_FINAL, EMPTY_INITIAL, WorkflowFinalForm, WorkflowInitialForm, initialScore } from './WorkflowReviewForm';

export default function WorkflowWorkspace({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null), [loading, setLoading] = useState(true);
  const [initial, setInitial] = useState<InitialReviewPayload>(EMPTY_INITIAL), [final, setFinal] = useState<FinalRecordPayload>(EMPTY_FINAL);
  const [dirty, setDirty] = useState(false), [working, setWorking] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false), [leaveTo, setLeaveTo] = useState<string | null>(null);
  const loadVersion = useRef(0);
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    const data = await fetchReviewWorkspace(jobId);
    if (version !== loadVersion.current) return;
    setWorkspace(data);
    setInitial({ checked_item_ids: data.my_submission?.checked_items.map(item => item.check_item_id) ?? [], item_reasons: Object.fromEntries((data.my_submission?.checked_items ?? []).map(item => [item.check_item_id, item.reason])), category_notes: data.my_submission?.category_notes ?? {}, overall_comment: data.my_submission?.overall_comment ?? '', private_note: data.my_submission?.private_note ?? '' });
    setFinal(data.my_record ? { sheet_result: data.my_record.sheet_result as FinalRecordPayload['sheet_result'], slide_result: data.my_record.slide_result as FinalRecordPayload['slide_result'], sheet_failed_reason: data.my_record.sheet_failed_reason, slide_failed_reason: data.my_record.slide_failed_reason, checklist: data.my_record.checklist, feedback_checks: data.my_record.feedback_checks, overall_comment: data.my_record.overall_comment } : EMPTY_FINAL);
    setDirty(false);
  }, [jobId]);
  useEffect(() => { setLoading(true); load().catch(err => setError(err instanceof Error ? err.message : '無法載入工作區')).finally(() => setLoading(false)); }, [load]);
  const isFinal = workspace?.job.job_type === 'final_review', round = isFinal ? 'final' : 'initial';
  const number=workspace?.job.round_no??1;
  const back = '/review/tasks?round='+round+(number>1?'&cycle='+number:'');
  const submitted = isFinal ? workspace?.my_record?.review_state === 'submitted' : !!workspace?.my_submission && ['submitted', 'edited'].includes(workspace.my_submission.review_state);
  const locked = !!workspace?.job.locked || !workspace?.my_slot || !!workspace?.job.is_author;
  function navigate(href: string) { if (dirty && !locked) setLeaveTo(href); else router.push(href); }
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    let restoring = false;
    const pop = (event: PopStateEvent) => {
      if (restoring) { restoring = false; return; }
      event.stopImmediatePropagation();
      const destination = window.location.href;
      restoring = true;
      history.go(1);
      setLeaveTo(destination);
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element).closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download') || anchor.href === location.href || anchor.getAttribute('href')?.startsWith('#')) return;
      event.preventDefault(); event.stopPropagation(); setLeaveTo(anchor.href);
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', click, true);
    window.addEventListener('popstate', pop, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); window.removeEventListener('popstate', pop, true); };
  }, [dirty]);
  function validate() {
    if (locked) return '此任務目前只能檢視';
    if (!isFinal) return '';
    if (!final.sheet_result || !final.slide_result) return '請完成教案紙與投影片判定';
    if ((final.sheet_result === 'failed' && !final.sheet_failed_reason?.trim()) || (final.slide_result === 'failed' && !final.slide_failed_reason?.trim())) return '未通過的判定需要填寫理由';
    if (workspace?.initial_feedback.some(item => !item.is_reference && !final.feedback_checks?.[item.id])) return '請完成所有初驗回饋的總驗確認';
    return '';
  }
  async function save(complete: boolean, destination?: string) {
    if (complete) { const message = validate(); if (message) { setError(message); setLeaveTo(null); return; } }
    if (locked) return;
    setWorking(true); setError('');
    try {
      if (isFinal) await (complete ? submitFinalRecord : saveFinalDraft)(jobId, final);
      else await (complete ? submitInitialReview : saveInitialDraft)(jobId, initial);
      await load(); setConfirm(false); setLeaveTo(null);
      setNotice(complete ? submitted ? '已更新驗收結果，組長鎖定前仍可修改。' : '已完成驗收，組長鎖定前仍可修改。' : '已暫存，任務狀態為驗收中。');
      if (destination) router.push(destination);
    } catch (err) { setError(err instanceof Error ? err.message : '儲存失敗，請重試'); }
    finally { setWorking(false); }
  }
  if (loading) return <p role="status" className="py-10">正在載入驗收工作區…</p>;
  if (!workspace) return <div className="rounded-lg bg-white p-8"><p role="alert" className="text-status-alert">{error || '找不到驗收任務'}</p><button className={`${BTN} mt-4`} onClick={() => navigate(back)}>返回我的驗收任務</button></div>;
  const score = workspace.rubric ? initialScore(workspace.rubric, initial) : null;
  return <div className="space-y-4 font-['Noto_Sans_TC']">
    <button type="button" className="text-[14px] text-primary-900" onClick={() => navigate(back)}>← 我的驗收任務</button>
    <PageHead title={String(workspace.snapshot.metadata.tp_name ?? '驗收工作區')} subtitle={`${String(workspace.snapshot.metadata.team ?? '')}家・${isFinal ? '總驗' : '初驗'}・標準 v${workspace.rubric?.version ?? '—'}`} />
    {locked ? <p className="rounded-lg bg-black-100 p-3 text-[14px] text-black-700">{workspace.job.is_author ? '你是這份教案的撰寫者，不能驗收；請聯絡教案組調整分配。' : '組長已鎖定結果或此頁為主管檢視，目前不能修改。'}</p> : submitted ? <p className="rounded-lg bg-status-done-bg p-3 text-[14px] text-status-done">你已完成這份驗收，組長鎖定結果前仍可修改；改完請按「更新結果」。</p> : null}
    {workspace.job.same_family && !workspace.job.is_author && <p className="rounded-lg bg-primary-100 p-3 text-[14px] text-primary-900">提醒：這是同家教案，教案組已手動指派給你，可以照常驗收。</p>}
    {notice && <p role="status" className="text-[14px] text-status-done">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}
    {number>1 && workspace.initial_feedback.length>0 && <details className="space-y-2 rounded-lg bg-white p-4">
      <summary className="cursor-pointer font-semibold">來源輪回饋與送件時的回覆</summary>
      {workspace.initial_feedback.map(item=><article className="border-t border-black-200 py-2" key={item.id}>
        <strong>{item.criterion}</strong><p>{item.body}</p>
        {item.responses.map((body,index)=><p className="mt-1 text-black-700" key={index}>回覆：{body}</p>)}
      </article>)}
    </details>}
    <ReviewWorkspace workspace={workspace}>{workspace.rubric ? isFinal ? <WorkflowFinalForm rubric={workspace.rubric} value={final} feedback={workspace.initial_feedback} disabled={locked || working} onChange={value => { setFinal(value); setDirty(true); setNotice(''); }} /> : <WorkflowInitialForm rubric={workspace.rubric} value={initial} disabled={locked || working} onChange={value => { setInitial(value); setDirty(true); setNotice(''); }} /> : <p>這個任務還沒有採用的驗收標準，請聯絡教案組。</p>}</ReviewWorkspace>
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-end gap-3 rounded-lg border border-black-200 bg-white p-4 shadow-lg"><p role="status" className="mr-auto text-[13px] text-black-700">{dirty ? '有未儲存的變更' : notice || (submitted ? '已完成' : workspace.my_submission || workspace.my_record ? '已暫存' : '尚未儲存')}</p><button className={BTN} disabled={working} onClick={() => navigate(back)}>關閉</button>{!locked && <>{!submitted && <button className={BTN} disabled={working} onClick={() => void save(false)}>暫存</button>}<button className={BTN_PRIMARY} disabled={working || !workspace.rubric} onClick={() => { const message = validate(); if (message) setError(message); else setConfirm(true); }}>{submitted ? '更新結果' : `完成${isFinal ? '總驗' : '初驗'}`}</button></>}</div>
    <Dialog open={confirm} onClose={() => setConfirm(false)} busy={working} title={`${submitted ? '更新' : '完成'}這份${isFinal ? '總驗' : '初驗'}？`} size="sm" footer={<><button className={BTN} disabled={working} onClick={() => setConfirm(false)}>返回檢查</button><button className={BTN_PRIMARY} disabled={working} onClick={() => void save(true)}>{submitted ? '更新結果' : '確認完成'}</button></>}>
      {isFinal ? <p className="leading-7">教案紙：{final.sheet_result === 'passed' ? '通過' : '未通過'}<br />投影片：{final.slide_result === 'passed' ? '通過' : '未通過'}</p> : <><p className="text-[17px] font-semibold">加權分數 {score?.score}・{score?.band}</p><p className="mt-3 text-[14px]">未達標 {initial.checked_item_ids.length} 項。{!initial.checked_item_ids.length && '沒有勾選任何缺失，將以滿分完成。'}</p>{workspace.rubric?.check_items?.some(item => initial.checked_item_ids.includes(item.id) && !initial.category_notes?.[item.category]?.trim() && !initial.item_reasons[item.id]?.trim()) && <p className="mt-3 rounded-lg bg-primary-100 p-3 text-[14px]">部分勾選項目沒有補充說明，請確認作者能理解要修改的內容。</p>}</>}
      <p className="mt-4 text-[13px] text-black-500">完成後仍可在組長鎖定結果前回來修改；若組長已設定結果，更新後會標示需要重新確認。</p>{error && <p role="alert" className="mt-3 text-status-alert">{error}</p>}
    </Dialog>
    <Dialog open={leaveTo !== null} onClose={() => setLeaveTo(null)} busy={working} title="有尚未儲存的變更" size="sm" footer={<><button className={BTN} onClick={() => setLeaveTo(null)} disabled={working}>繼續編輯</button><button className={BTN} disabled={working} onClick={() => { const href = leaveTo!; setDirty(false); setLeaveTo(null); router.push(href); }}>不儲存，直接離開</button><button className={BTN_PRIMARY} disabled={working} onClick={() => void save(!!submitted, leaveTo!)}>{submitted ? '更新結果並離開' : '暫存並離開'}</button></>}><p className="text-[15px] leading-7">直接離開不會保留這次的變更。{submitted ? '要先更新已完成的結果嗎？' : '要先暫存嗎？暫存後任務狀態會是驗收中。'}</p>{error && <p role="alert" className="mt-3 text-status-alert">{error}</p>}</Dialog>
  </div>;
}
