'use client';

import {useReviewNumber,useReviewPeriod} from '@/features/review-shared/ReviewPeriod';
import { PeriodSchedule } from "./PeriodSchedule";
import { RemedialPanel } from "./RemedialPanel";
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PageHead } from '@/components/layout/PageHead';
import { Card, MetricCard } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { StatusChip } from '@/features/review-shared/StatusChip';
import { formatDateTime } from '@/features/review-shared/format';
import type { Round } from '@/features/review-shared/types';
import { WorkflowAssignments } from '@/features/admin/assignments/WorkflowAssignments';
import { WorkflowResults } from '@/features/admin/results/WorkflowResults';
import { WorkflowAnnouncementDialog, type AnnouncementTemplate } from '@/features/announcement/WorkflowAnnouncementDialog';
import { fetchAllFamilyPlans, fetchFamilySubmissions, type FamilyPlan, type FamilySubmissionProgress } from '@/services/review';
import { fetchWorkflow, toggleUploadLock, type WorkflowOverview, type WorkflowStep } from '@/services/workflow';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';

const STEPS: { key: WorkflowStep; label: string }[] = [{ key: 'submit', label: '送件' }, { key: 'assign', label: '分配與發布' }, { key: 'progress', label: '驗收進度' }, { key: 'results', label: '結果與公告' }];

function SubmissionStep({ round }: { round: Round }) {
  const [families, setFamilies] = useState<FamilySubmissionProgress[]>([]), [plans, setPlans] = useState<FamilyPlan[]>([]), [open, setOpen] = useState<FamilySubmissionProgress | null>(null), [error, setError] = useState('');
  useEffect(() => { let active = true; Promise.all([fetchFamilySubmissions(round), fetchAllFamilyPlans(round)]).then(([rows, items]) => { if (active) { setFamilies(rows); setPlans(items); } }).catch(err => { if (active) setError(err instanceof Error ? err.message : '無法讀取送件清單'); }); return () => { active = false; }; }, [round]);
  const {context}=useTermContext();
  const {closed}=useReviewPeriod(context,round);
  const grouped=new Map<string, FamilySubmissionProgress & {batches:FamilySubmissionProgress[]}>();
  for(const batch of [...families].sort((a,b)=>(a.submitted_at??'').localeCompare(b.submitted_at??''))){
    const group=grouped.get(batch.family_id);
    grouped.set(batch.family_id,{...batch,snapshot_count:(group?.snapshot_count??0)+batch.snapshot_count,batches:[...(group?.batches??[]),batch]});
  }
  const rows = [...grouped.values()].sort((a, b) => Number(a.submitted) - Number(b.submitted));
  return <div className="space-y-4">{error && <p role="alert" className="text-status-alert">{error}</p>}<div className="grid grid-cols-3 gap-4"><MetricCard label="已送出家別" value={`${rows.filter(row => row.submitted).length} / ${rows.length}`} /><MetricCard label="送驗教案" value={rows.reduce((sum, row) => sum + row.snapshot_count, 0)} /><MetricCard label="尚未送出" value={rows.filter(row => !row.submitted).length} /></div>{round === 'final' && <p className="rounded-lg bg-primary-100 p-3 text-[14px]">總驗僅收最近一次初驗公告通過的教案；教案紙與投影片必填，學習單選填。家長整批送出後，檔案與修改說明一起凍結。</p>}
    <div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr>{['家別', '送件狀態', '送出時間', '送驗教案', ...(round === 'final' ? ['修改版備齊'] : []), '查看'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{rows.map(row => { const items = plans.filter(plan => plan.family_id === row.family_id && plan.eligible); return <tr key={row.family_id} className={TR}><td className={TD}>{row.family_name}</td><td className={TD}><StatusChip status={row.submitted ? '已送出' : items.length ? '尚未送出' : '本輪沒有教案'} tone={row.submitted ? 'done' : 'idle'} />{round==='final' && row.submitted && !closed && !context?.stage_state.final.result_published && <p>可補送 {items.filter(p=>p.scope_included && !p.included).length} 份</p>}</td><td className={TD}>{row.batches.map((batch,i)=><p key={i}>{i>0?'補送 '+i+'・'+batch.snapshot_count+' 份・':''}{formatDateTime(batch.submitted_at)}</p>)}</td><td className={TD}>{row.submitted ? `${row.snapshot_count} 份` : '—'}</td>{round === 'final' && <td className={TD}>{items.filter(plan => plan.revision?.sheet && plan.revision?.slide).length} / {items.length} 份</td>}<td className={TD}>{row.submitted && <button type="button" className="text-primary-900 underline" onClick={() => setOpen(row)}>查看送件</button>}</td></tr>; })}</tbody></table></div>
    <Dialog open={open !== null} onClose={() => setOpen(null)} size="lg" title={`${open?.family_name ?? ''}家${round === 'final' ? '總驗' : '初驗'}送件清單`}><div className="space-y-3">{plans.filter(plan => plan.family_id === open?.family_id && plan.included).map(plan => <article key={plan.plan_id} className="rounded-lg border border-black-200 p-4 text-[14px]"><h3 className="text-[15px] font-semibold">{plan.tp_name}</h3><p className="my-2 text-black-500">{plan.writer_names.join('、')}・{plan.category}</p><div className="flex flex-wrap gap-3">{plan.sheet_url && <a className="text-primary-900 underline" href={plan.sheet_url} target="_blank" rel="noopener noreferrer">查看教案紙</a>}{round === 'final' && plan.slide_url && <a className="text-primary-900 underline" href={plan.slide_url} target="_blank" rel="noopener noreferrer">查看投影片</a>}{plan.worksheets.map(file => <a key={file.id} className="text-primary-900 underline" href={file.url} target="_blank" rel="noopener noreferrer">{file.name}</a>)}</div></article>)}</div></Dialog>
  </div>;
}

export default function WorkflowAdmin() {
  const { context, can, reload: reloadContext } = useTermContext();
  const termId = context?.current_term?.id;
  const params = useSearchParams(), router = useRouter();
  const cycle=useReviewNumber();
  const {complete}=useReviewPeriod(context,'initial');
  const rawTab = params?.get('tab'), tab = rawTab === 'initial' || rawTab === 'final' ? rawTab : 'overview';
  const [overview, setOverview] = useState<WorkflowOverview | null>(null), [error, setError] = useState(''), [working, setWorking] = useState(false);
  const [lockConfirm, setLockConfirm] = useState(false), [announcement, setAnnouncement] = useState<{ stage: Round; kind: AnnouncementTemplate } | null>(null);
  const reload = useCallback(async () => { if (!termId || !can('review.manage')) return; try { setOverview(await fetchWorkflow(termId)); setError(''); } catch (err) { setError(err instanceof Error ? err.message : '無法載入驗收管理'); } }, [termId, can]);
  useEffect(() => { void reload(); const timer = window.setInterval(() => { if (!document.hidden) void reload(); }, 10000); return () => window.clearInterval(timer); }, [reload]);
  useEffect(() => { if (rawTab === 'rubric') router.replace('/admin/rubric'); }, [rawTab, router]);
  function go(nextTab: 'overview' | Round, step?: WorkflowStep) { router.replace(`/admin/review?tab=${nextTab}${step ? `&step=${step}` : ''}`); }
  async function lockUpload() { if (!termId || !overview) return; setWorking(true); try { await toggleUploadLock(termId, !overview.upload_locked); await reloadContext(); await reload(); setLockConfirm(false); } catch (err) { setError(err instanceof Error ? err.message : '變更失敗'); } finally { setWorking(false); } }
  if (!can('review.manage')) return <p className="py-8">只有教案組可以管理驗收流程。</p>;
  const round = tab === 'overview' ? null : tab;
  const progress = round ? overview?.rounds[round] : null;
  const legacyStep: Record<string, WorkflowStep> = { submissions: 'submit', assignments: 'assign', results: 'results' };
  const desired = params?.get('step') ?? legacyStep[params?.get('view') ?? ''];
  const step = STEPS.some(item => item.key === desired) ? desired as WorkflowStep : progress?.current_step ?? 'submit';
  const allowed = (value: WorkflowStep) => !!progress?.open && (value === 'submit' || value === 'assign' && progress.jobs > 0 || value === 'progress' && progress.assignment_published || value === 'results' && progress.all_reviews_done);
  const why = (value: WorkflowStep) => !progress?.open ? '初驗結果公告後才開放總驗' : value === 'assign' ? '至少一家送出後才能分配' : value === 'progress' ? '發布驗收任務後開始' : '全部驗收完成後才能設定結果';
  return <div className="space-y-5 font-['Noto_Sans_TC']"><PageHead title="本期驗收管理" subtitle={`${context?.current_term?.label ?? ''}・管理送件、分配、驗收與結果公告`} />
    {termId && can("schedule.manage") && <PeriodSchedule key={termId} termId={termId} reload={reloadContext}/>}
    {!complete && <p role="status">請先完整設定四項驗收時程。成員與標準管理仍可使用。</p>}
    {complete && <div className="flex border-b border-black-200">{([{ key: 'overview', label: '總覽' }, { key: 'initial', label: '初驗' }, { key: 'final', label: '總驗' }] as const).map(item => <button type="button" key={item.key} className={`border-b-2 px-6 py-3 text-[15px] font-medium ${tab === item.key ? 'border-primary-900 text-primary-900' : 'border-transparent text-black-700'}`} onClick={() => go(item.key)}>{item.label}</button>)}</div>}
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}<button className="ml-3 underline" onClick={() => void reload()}>重新載入</button></p>}
    {!complete ? null : !overview ? <p role="status">正在載入驗收流程…</p> : tab === 'overview' ? <>
      <div className="grid gap-5 lg:grid-cols-2">{(['initial', 'final'] as const).map(stage => { const state = overview.rounds[stage]; return <Card key={stage}><div className="flex items-center justify-between gap-3"><h2 className="text-[17px] font-semibold">{stage === 'initial' ? '初驗' : '總驗'}</h2><StatusChip status={!state.open ? '尚未開始' : state.result_published ? '結果已公告' : STEPS.find(item => item.key === state.current_step)?.label ?? '進行中'} tone={state.result_published ? 'done' : state.open ? 'active' : 'idle'} /></div><p className="my-4 text-[14px] text-black-700">送驗 {state.jobs} 份・驗收 {state.completed}/{state.tasks} 筆完成・結果 {state.locked}/{state.jobs} 份鎖定</p><ol className="space-y-3">{STEPS.map((item, index) => <li key={item.key} className="flex items-center gap-3 text-[14px]"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-black-100 text-[12px]">{index + 1}</span>{item.label}</li>)}</ol><button type="button" className={`${BTN_PRIMARY} mt-5`} disabled={!state.open} onClick={() => go(stage)}>前往{stage === 'initial' ? '初驗' : '總驗'}</button></Card>; })}</div>
      <div className="grid gap-5 lg:grid-cols-2"><Card><h2 className="mb-3 text-[17px] font-semibold">驗收標準</h2><p className="mb-4 text-[14px] leading-7 text-black-700">採用新版本前可先保存草稿並預覽；已分配教案維持原標準版本。</p><Link className={BTN} href="/admin/rubric">管理驗收標準</Link></Card><Card><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-[17px] font-semibold">本期教案上傳</h2><StatusChip status={overview.upload_locked ? '已鎖定' : '開放中'} tone={overview.upload_locked ? 'locked' : 'done'} /></div><p className="text-[14px] leading-7 text-black-700">只鎖加入本輪驗收教案的檔案，文字仍可修改；排除教案、歷史教案、家長送件與驗收不受影響。鎖定期間新增的本期教案預設不參與驗收。</p><p className="my-3 text-[12px] text-black-500">上次切換：{formatDateTime(overview.upload_lock_changed_at)}</p><button className={BTN_PRIMARY} disabled={working} onClick={() => setLockConfirm(true)}>{overview.upload_locked ? '重新開放上傳' : '鎖定本期上傳'}</button></Card></div><p className="text-[13px] text-black-500">上傳由組長手動開放與鎖定，截止提醒沿用群組公告。</p>
    </> : progress && round && termId ? <>
      {round==="initial" && <RemedialPanel key={cycle} termId={termId} refresh={overview}/>}
      {(round==="final" || cycle===1) && <>
      <ol className="grid grid-cols-4 gap-3" aria-label={`${round === 'initial' ? '初驗' : '總驗'}步驟`}>{STEPS.map((item, index) => <li key={item.key}><button type="button" disabled={!allowed(item.key)} title={!allowed(item.key) ? why(item.key) : undefined} aria-current={step === item.key ? 'step' : undefined} className={`h-full w-full rounded-lg border p-3 text-left text-[14px] disabled:opacity-45 ${step === item.key ? 'border-primary-900 bg-primary-100' : 'border-black-200 bg-white'}`} onClick={() => go(round, item.key)}><span className="mb-1 block text-[12px] text-black-500">{index + 1}</span><b>{item.label}</b></button></li>)}</ol>
      {!allowed(step) ? <p className="rounded-lg border border-black-200 bg-white p-6 text-[15px]">{why(step)}</p> : step === 'submit' ? <SubmissionStep key={`${round}-submission`} round={round} /> : step === 'assign' || step === 'progress' ? <WorkflowAssignments key={`${round}-${step}`} termId={termId} round={round} published={progress.assignment_published} progressOnly={step === 'progress'} onChanged={reload} onPublish={() => setAnnouncement({ stage: round, kind: 'schedule' })} /> : <WorkflowResults key={round} termId={termId} round={round} onChanged={reload} onPublish={() => setAnnouncement({ stage: round, kind: 'result' })} />}
      </>}
    </> : null}
    <Dialog open={lockConfirm} onClose={() => setLockConfirm(false)} busy={working} title={overview?.upload_locked ? '重新開放上傳？' : '鎖定全團的本期上傳？'} footer={<><button className={BTN} disabled={working} onClick={() => setLockConfirm(false)}>取消</button><button className={BTN_PRIMARY} disabled={working} onClick={() => void lockUpload()}>{overview?.upload_locked ? '重新開放' : '確認鎖定'}</button></>}><p className="text-[15px] leading-7">{overview?.upload_locked ? '撰寫者可再替換加入本輪驗收教案的檔案，家長已送出的教案仍保持鎖定。' : '加入本輪驗收的教案不能替換檔案，但仍可修改文字。鎖定期間新上傳的本期教案預設不參與驗收，家長不能重新納入；家長仍可正常送件。'}</p>{error && <p className="mt-3 text-status-alert">{error}</p>}</Dialog>
    <WorkflowAnnouncementDialog open={!!announcement} initialRound={announcement?.stage} initialTemplate={announcement?.kind} onClose={() => setAnnouncement(null)} onPublished={reload} />
  </div>;
}
