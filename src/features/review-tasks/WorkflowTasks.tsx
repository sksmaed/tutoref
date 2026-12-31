'use client';

import { CycleTabs, useReviewNumber, useReviewPeriod } from '@/features/review-shared/ReviewPeriod';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHead } from '@/components/layout/PageHead';
import { MetricCard } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { RoundTabs, useRound } from '@/features/review-shared/RoundTabs';
import { StatusChip } from '@/features/review-shared/StatusChip';
import { FeedbackItemList } from '@/features/review-author/FeedbackItemList';
import { BTN } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';
import { fetchFeedbackItems, fetchMyReviewJobs, updateFeedbackStatus, type FeedbackItemRow, type FeedbackStatus, type ReviewJobRow } from '@/services/review';
import { fetchAuthorWorkflow, type AuthorWorkflowPlan } from '@/services/workflow';

export default function WorkflowTasks() {
  const { context, can } = useTermContext();
  const round = useRound(), roundLabel = round === 'initial' ? '初驗' : '總驗';
  const author = can('plan.current_author'), reviewer = can('review.submit'), termId = context?.current_term?.id;
  const [plans, setPlans] = useState<AuthorWorkflowPlan[]>([]), [assignedJobs, setJobs] = useState<ReviewJobRow[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [target, setTarget] = useState<AuthorWorkflowPlan | null>(null), [feedback, setFeedback] = useState<FeedbackItemRow[]>([]), [working, setWorking] = useState(false), [feedbackLoading, setFeedbackLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!termId) { setLoading(false); return; }
    setLoading(true);
    try { const [mine, assigned] = await Promise.all([author ? fetchAuthorWorkflow(round) : [], reviewer ? fetchMyReviewJobs(termId, round) : []]); setPlans(mine); setJobs(assigned); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : '無法載入驗收任務'); }
    finally { setLoading(false); }
  }, [termId, author, reviewer, round]);
  useEffect(() => { setTarget(null); void reload(); }, [reload]);
  async function view(plan: AuthorWorkflowPlan) {
    setTarget(plan); setFeedback([]); setFeedbackLoading(true);
    try { if (plan.job_id && plan.result_published) setFeedback(await fetchFeedbackItems(plan.job_id)); }
    catch (err) { setError(err instanceof Error ? err.message : '無法載入回饋'); }
    finally { setFeedbackLoading(false); }
  }
  async function respond(id: string, status: FeedbackStatus, body: string) {
    setWorking(true);
    try { await updateFeedbackStatus(id, status, body); await reload(); if (target?.job_id) setFeedback(await fetchFeedbackItems(target.job_id)); }
    finally { setWorking(false); }
  }
  const cycle=useReviewNumber();
  const {complete}=useReviewPeriod(context,round);
  const jobs=assignedJobs.filter(job=>round==='final'||job.round_no===cycle);
  if(context && !complete) return <p role="status">請等待教案組長完整設定四項驗收時程。</p>;
  const done = jobs.filter(job => ['submitted', 'edited'].includes(job.my_review_state ?? '')).length;
  const drafting = jobs.filter(job => job.my_review_state === 'draft').length;
  return <div className="space-y-5 font-['Noto_Sans_TC']"><PageHead title="我的驗收任務" subtitle={`${context?.current_term?.label ?? ''}・自己教案的回饋與指派給你的驗收工作`} actions={context?.memberships?.length ? <Link className={BTN} href={`/review/family?round=${round}`}>家內教案</Link> : undefined} /><RoundTabs />
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}<button className="ml-3 underline" onClick={() => void reload()}>重新載入</button></p>}
    {loading && !plans.length && !jobs.length && <p role="status" className="py-8">正在載入任務…</p>}
    {author && <section className="space-y-3"><h2 className="text-[17px] font-semibold">我的教案</h2><p className="text-[13px] text-black-500">結果在教案組公告後才顯示；家長可從家內教案查看公開回饋。</p><div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr>{['教案', `${roundLabel}送件`, '驗收結果', round === 'initial' ? '回饋處理' : '總驗修改版', '查看'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{plans.map(plan => <tr key={plan.plan_id} className={TR}><td className={TD}><p className="font-medium">{plan.tp_name}</p><p className="text-[12px] text-black-500">{plan.family}家・{plan.category}</p></td><td className={TD}><StatusChip status={!plan.scope_included ? '不參與驗收' : !plan.eligible ? '本期不進驗收' : plan.submitted ? '已送出' : '尚未送出'} /></td><td className={TD}>{plan.decision ? <StatusChip status={plan.decision === 'passed' ? '通過' : '補驗'} /> : plan.submitted ? <StatusChip status="驗收中" /> : '—'}</td><td className={TD}>{round === 'initial' ? plan.result_published ? `${plan.feedback_done}/${plan.feedback_total} 已處理` : '—' : plan.revision ? <StatusChip status="修改版已上傳" tone="done" /> : plan.eligible ? <StatusChip status="尚未上傳修改版" tone="active" /> : '—'}</td><td className={TD}><button type="button" className="text-primary-900 underline" onClick={() => void view(plan)}>{round === 'initial' && plan.result_published ? '查看回饋' : '查看'}</button></td></tr>)}</tbody></table>{!plans.length && !loading && <p className="p-8 text-center text-black-500">本期還沒有你的教案。</p>}</div></section>}
    {reviewer && <section className="space-y-4"><h2 className="text-[17px] font-semibold">待驗收教案</h2>{round==='initial' && <CycleTabs numbers={assignedJobs.map(job=>job.round_no)}/>}{!context?.stage_state?.[round].assignment_published ? <p className="rounded-lg border border-black-200 bg-white p-6">{roundLabel}驗收任務尚未開放，請等待教案組發布。</p> : <><div className="grid grid-cols-3 gap-4"><MetricCard label="待驗收" value={jobs.length - done - drafting} /><MetricCard label="驗收中（已暫存）" value={drafting} /><MetricCard label="已完成" value={done} /></div><p className="text-[13px] text-black-500">按「暫存」後列為驗收中；按「完成」後，在組長鎖定結果前仍可回來修改。截止時間由教案組另於群組公告。</p><div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr>{['教案', '家別', '任務狀態', '操作'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{jobs.map(job => { const completed = ['submitted', 'edited'].includes(job.my_review_state ?? ''); const locked = job.frozen || ['result_locked', 'result_published'].includes(job.job_state); return <tr key={job.id} className={TR}><td className={TD}><p className="font-medium">{job.tp_name}{round==="initial" && `・第 ${job.round_no} 輪`}</p><p className="text-[12px] text-black-500">{job.grade}・{job.duration} 分鐘</p></td><td className={TD}>{job.family}</td><td className={TD}><StatusChip status={completed ? '已完成' : job.my_review_state === 'draft' ? '驗收中' : '待驗收'} /><p className="mt-1 text-[12px] text-black-500">{locked ? '結果已鎖定' : completed ? '鎖定前可修改' : ''}</p></td><td className={TD}><Link className={BTN} href={`/review/tasks/${job.id}`}>{completed ? locked ? '查看驗收' : '查看／修改' : job.my_review_state === 'draft' ? '繼續驗收' : '開始驗收'}</Link></td></tr>; })}</tbody></table>{!jobs.length && <p className="p-8 text-center text-black-500">本輪沒有指派給你的教案。</p>}</div></>}</section>}
    {!author && !reviewer && <p className="rounded-lg bg-white p-6">目前沒有撰寫者或驗收者任務。請從家內教案查看你所屬家的教案。</p>}
    <Dialog open={!!target} title={`${target?.tp_name ?? ''}・${roundLabel}`} busy={working} onClose={() => setTarget(null)} size="lg" footer={<><Link className={BTN} href={`/review/family?round=${round}`}>前往家內教案</Link><button className={BTN} disabled={working} onClick={() => setTarget(null)}>完成</button></>}><p className="mb-4 text-[15px]">驗收結果：{target?.decision === 'passed' ? '通過' : target?.decision === 'remedial' ? '補驗' : target?.submitted ? '驗收中，結果尚未公告' : '尚未送出'}</p>{feedbackLoading ? <p role="status">正在載入回饋…</p> : target?.result_published ? <FeedbackItemList items={feedback} working={working} readonly={!target.can_respond} onRespond={respond} /> : <p className="rounded-lg bg-black-100 p-4 text-[14px] text-black-700">教案組公告後，這裡才會顯示結果與回饋。</p>}{target?.can_respond && <p className="mt-4 text-[13px] text-black-500">處理狀態會提供總驗驗收者參考，家長送出總驗後不能再修改。</p>}{round === 'final' && !target?.final_submitted && <p className="mt-4 text-[14px]">請至家內教案的總驗頁籤上傳修改版；教案紙與投影片必填，學習單選填。</p>}</Dialog>
  </div>;
}
