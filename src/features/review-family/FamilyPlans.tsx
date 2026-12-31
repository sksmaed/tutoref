'use client';

import { CycleTabs, useReviewNumber, useReviewPeriod } from '@/features/review-shared/ReviewPeriod';

import { PublicHistory } from "./PublicHistory";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PageHead } from '@/components/layout/PageHead';
import { Dialog } from '@/components/ui/Dialog';
import { MetricCard } from '@/components/ui/Card';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { RoundTabs, useRound } from '@/features/review-shared/RoundTabs';
import { StatusChip } from '@/features/review-shared/StatusChip';
import { TeachingPlanDetailModal } from '@/features/teaching-plan/TeachingPlanDetailModal';
import { fetchTeachingPlanDetail, type TeachingPlanDetail } from '@/services/teaching-plan';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';
import { fetchFamilyPlansFor, fetchFamilySubmissions, submitFamilyRound, type FamilyPlan, type FamilySubmissionProgress } from '@/services/review';
import { setPlanScope } from '@/services/workflow';
import { FinalRevisionDialog } from './FinalRevisionDialog';

const INPUT = 'rounded-lg border border-black-200 bg-white px-3 py-2 text-[14px]';
const GROUPS = [{ key: 'pending', label: '本輪待驗收' }, { key: 'completed', label: '已驗收' }, { key: 'excluded', label: '不參與團本驗收' }] as const;
function phase(plan: FamilyPlan) { return plan.result ? 'completed' : !plan.scope_included || !plan.eligible ? 'excluded' : 'pending'; }

export default function FamilyPlans() {
  const { context, loading: contextLoading } = useTermContext();
  const round = useRound(), label = round === 'final' ? '總驗' : '初驗';
  const families = context?.memberships ?? (context?.membership ? [context.membership] : []);
  const searchParams = useSearchParams();
  const [chosen, setChosen] = useState(searchParams?.get('familyId') ?? '');
  const family = families.find(item => item.family_id === chosen) ?? families[0];
  const familyId = family?.family_id;
  const [plans, setPlans] = useState<FamilyPlan[]>([]), [progress, setProgress] = useState<FamilySubmissionProgress | null>(null);
  const [loading, setLoading] = useState(true), [working, setWorking] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [query, setQuery] = useState(''), [category, setCategory] = useState(''), [writer, setWriter] = useState(''), [group, setGroup] = useState('all');
  const [confirm, setConfirm] = useState(false), [revision, setRevision] = useState<FamilyPlan | null>(null);
  const [detail, setDetail] = useState<TeachingPlanDetail | null>(null);
  const remedialKey=useRef<Record<string,string>>({});
  const key = useRef<string | null>(null);
  const termId = context?.current_term?.id;
  const finalOpen = round !== 'final' || !!context?.stage_state?.initial.result_published;
  const parent = !!family?.can_submit;
  const canWrite = !!family?.can_upload;
  const {complete,closed}=useReviewPeriod(context,round);
  const selectedCycle=useReviewNumber();
  const cycle=round==='initial'?selectedCycle:1;
  const supplement=round==='final' && !!progress?.submitted;
  const locked = round==="initial" ? !!progress?.submitted : !!context?.stage_state?.final.result_published;
  const uploadLocked = !!context?.policy?.upload_locked;
  const reload = useCallback(async () => {
    if (!familyId) { setLoading(false); return; }
    setLoading(true);
    try { const [rows, submissions] = await Promise.all([fetchFamilyPlansFor(familyId, round), fetchFamilySubmissions(round)]); setPlans(rows); setProgress(submissions.find(item => item.family_id === familyId) ?? null); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : '無法載入家內教案'); }
    finally { setLoading(false); }
  }, [familyId, round]);
  useEffect(() => { key.current = null; setConfirm(false); setRevision(null); setCategory(''); setWriter(''); setGroup('all'); void reload(); }, [reload]);
  const included = plans.filter(plan => phase(plan) === 'pending' && !plan.included && !plan.job_state);
  const excludedCount = plans.filter(plan => phase(plan) === 'excluded').length;
  const visible = useMemo(() => plans.filter(plan=>cycle===1 || plan.submitted_rounds.includes(cycle)).filter(plan => `${plan.tp_name} ${plan.writer_names.join(' ')}`.toLowerCase().includes(query.toLowerCase()) && (!category || category === plan.category) && (!writer || plan.writer_ids.includes(writer)) && (group === 'all' || phase(plan) === group)).sort((a, b) => Number(b.is_own) - Number(a.is_own)), [plans, query, category, writer, group, cycle]);
  async function toggle(plan: FamilyPlan) {
    setWorking(true); setError('');
    try { await setPlanScope(plan.plan_id, round, !plan.scope_included); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : '無法更新納入範圍'); }
    finally { setWorking(false); }
  }
  async function showDetail(id: string) {
    try { setDetail(await fetchTeachingPlanDetail(id)); }
    catch (err) { setError(err instanceof Error ? err.message : '無法讀取教案'); }
  }
  async function submit() {
    if (!termId || !familyId) return;
    setWorking(true); setError(''); key.current ??= crypto.randomUUID();
    try { await submitFamilyRound({ term_id: termId, family_id: familyId, stage: round, plan_ids: included.map(plan => plan.plan_id), missing: [] }, key.current); key.current=null; await reload(); setConfirm(false); setNotice(`${label}已送出，共 ${included.length} 份教案進入驗收。`); }
    catch (err) { setError(err instanceof Error ? err.message : '送出失敗，請重試'); }
    finally { setWorking(false); }
  }
  const table = (rows: FamilyPlan[]) => <div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr>{['教案名稱', '撰寫者', '類別', '教案紙', ...(round === 'final' ? ['投影片', '學習單'] : []), ...(parent ? ['驗收狀態'] : [])].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{rows.map(plan => <tr key={plan.plan_id} className={`${TR} ${plan.is_own ? 'bg-primary-100/40' : ''}`}>
    <td className={TD}>{plan.is_own && <span className="mb-1 inline-block rounded bg-primary-100 px-2 py-0.5 text-[12px] text-primary-900">我的教案</span>}<button type="button" onClick={() => void showDetail(plan.plan_id)} className="block text-left font-medium text-primary-900">{plan.tp_name}</button><PublicHistory plan={plan}/><p className="text-[12px] text-black-500">{plan.grade}・{plan.duration} 分鐘</p></td>
    <td className={TD}>{plan.writer_names.join('、')}</td><td className={TD}>{plan.category}</td>
    <td className={TD}>{plan.sheet_url ? <a href={plan.sheet_url} target="_blank" rel="noopener noreferrer" className="text-primary-900 underline">查看教案紙</a> : <span className="text-black-500">檔案處理中</span>}{plan.can_edit && !closed && <div className="mt-2">{round === 'final' && plan.eligible ? <button type="button" className="text-[13px] text-primary-900 underline" onClick={() => setRevision(plan)}>{plan.revision ? '更新總驗修改版' : '上傳總驗修改版'}</button> : <Link className="text-[13px] text-primary-900 underline" href={`/upload?planId=${plan.plan_id}`}>編輯教案</Link>}</div>}{plan.included && plan.is_own && <p className="mt-1 text-[12px] text-black-500">已送驗，已鎖定</p>}</td>
    {round === 'final' && <><td className={TD}>{plan.slide_url ? <a href={plan.slide_url} target="_blank" rel="noopener noreferrer" className="text-primary-900 underline">查看投影片</a> : <span className={plan.eligible && plan.scope_included ? 'text-status-alert' : 'text-black-500'}>未附{plan.eligible && plan.scope_included ? '（必填）' : ''}</span>}</td><td className={TD}>{plan.worksheets.length ? plan.worksheets.map(file => <a key={file.id} href={file.url} target="_blank" rel="noopener noreferrer" className="block text-[13px] text-primary-900 underline">{file.name}</a>) : <span className="text-black-500">未附（選填）</span>}</td></>}
    {parent && <td className={TD}><StatusChip status={supplement && !closed && !locked && included.includes(plan) ? '可補送' : plan.result === 'passed' ? '通過' : plan.result === 'remedial' ? '補驗' : !plan.eligible ? '本期不進驗收' : !plan.scope_included ? '不參與驗收' : plan.included ? '驗收中' : '本輪納入'} tone={plan.result === 'passed' ? 'done' : plan.result === 'remedial' ? 'alert' : plan.scope_included ? 'active' : 'locked'} />{plan.can_manage_scope && !closed && !locked && !plan.result && !plan.included && !plan.job_state && finalOpen && <button type="button" disabled={working || (uploadLocked && !plan.scope_included)} className="mt-2 block text-[13px] text-primary-900 underline disabled:opacity-40" onClick={() => void toggle(plan)}>{plan.scope_included ? '設為不參與' : '納入本輪'}</button>}{!plan.eligible && <p className="mt-1 text-[12px] text-black-500">尚未取得最新初驗通過資格</p>}</td>}
  </tr>)}</tbody></table>{!rows.length && <p className="p-8 text-center text-[14px] text-black-500">沒有符合條件的教案。</p>}</div>;
  if(context && !complete) return <p role="status">請等待教案組長完整設定四項驗收時程。</p>;
  if (!contextLoading && !families.length) return <p className="py-8 text-black-700">目前沒有可查看的家別。</p>;
  return <div className="space-y-4 font-['Noto_Sans_TC']">
    <PageHead title="家內教案" subtitle={`${context?.current_term?.label ?? ''}・${family?.family_name ?? ''}家`} actions={canWrite ? <Link className={BTN_PRIMARY} href={`/upload?entry=family&familyId=${familyId}`}>上傳教案</Link> : undefined} />
    {families.length > 1 && <label className="flex items-center gap-3 text-[14px]">查看家別<select className={INPUT} aria-label="查看家別" value={familyId} onChange={event => setChosen(event.target.value)} disabled={working}>{families.map(item => <option key={item.family_id} value={item.family_id}>{item.family_name}</option>)}</select></label>}
    <RoundTabs />
    {round==='initial' && <CycleTabs numbers={plans.flatMap(p=>[...p.submitted_rounds,...(p.pending_round?[p.pending_round]:[])])}/>}
    {cycle>1 && <p>第 {cycle} 輪補驗不設截止時間。送件後保留該輪版本。</p>}
    {round==="initial" && plans.filter(p=>p.pending_round===cycle).map(p=><section key={p.plan_id} className="flex flex-wrap items-center gap-4 rounded-lg border border-primary-300 bg-primary-100 p-4"><strong>第 {p.pending_round} 輪補驗・{p.tp_name}</strong><span>不設截止時間</span>{p.revision?.sheet && <a className="underline" href={p.revision.sheet.url} target="_blank" rel="noopener noreferrer">最新教案紙</a>}{p.revision?.slide && <a className="underline" href={p.revision.slide.url} target="_blank" rel="noopener noreferrer">最新投影片</a>}{p.is_own && canWrite && <button className={BTN} onClick={()=>setRevision(p)}>更新修改版</button>}{parent && <button className={BTN_PRIMARY} disabled={working} onClick={async()=>{if(!termId || !familyId || !window.confirm("確認以最新教案送出補驗？送出後無法撤回。")) return; setWorking(true); try{await submitFamilyRound({term_id:termId,family_id:familyId,stage:round,round_no:p.pending_round!,plan_ids:[p.plan_id],missing:[]},remedialKey.current[p.plan_id]??=crypto.randomUUID());delete remedialKey.current[p.plan_id];await reload();setNotice("補驗已送件");}catch(e){setError(e instanceof Error?e.message:"送件失敗");}finally{setWorking(false);}}}>送出補驗</button>}</section>)}
    {notice && <p role="status" className="rounded-lg bg-status-done-bg p-3 text-[14px] text-status-done">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}<button className="ml-3 underline" onClick={() => void reload()}>重新載入</button></p>}
    {uploadLocked && <p className="rounded-lg bg-black-100 p-3 text-[14px] text-black-700">教案組已鎖定加入本輪驗收教案的檔案上傳，文字資訊仍可修改；不參與驗收的教案不受影響。</p>}
    {cycle>1 ? (visible.length>0 && table(visible)) : !finalOpen ? <p className="rounded-lg border border-black-200 bg-white p-6">總驗尚未開放。初驗結果公告後，請先處理回饋，再上傳總驗修改版。</p> : <>
      <p className="rounded-lg bg-white p-4 text-[14px] leading-6">{locked ? `本家已送出${label}；納入的教案與檔案已凍結，不參與驗收的教案仍可修改。` : parent ? `確認納入名單後一次送出${label}。篩選只影響顯示，送件以本輪納入的完整清單為準。` : '可查看全家教案，只能編輯自己的教案；送驗名單由家長確認與送出。'}</p>
      {parent && <div className="grid grid-cols-3 gap-4">{GROUPS.map(item => <MetricCard key={item.key} label={item.label} value={plans.filter(plan => phase(plan) === item.key).length} />)}</div>}
      <div className="flex flex-wrap items-center gap-3"><input aria-label="搜尋家內教案" placeholder="搜尋教案名稱或撰寫者" className={`${INPUT} min-w-48 flex-1`} value={query} onChange={event => setQuery(event.target.value)} /><select aria-label="篩選類別" className={INPUT} value={category} onChange={event => setCategory(event.target.value)}><option value="">全部類別</option>{[...new Set(plans.map(plan => plan.category))].map(value => <option key={value}>{value}</option>)}</select><select aria-label="篩選撰寫者" className={INPUT} value={writer} onChange={event => setWriter(event.target.value)}><option value="">全部撰寫者</option>{[...new Map(plans.flatMap(plan => plan.writer_ids.map((id, index) => [id, plan.writer_names[index] ?? id] as const))).entries()].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>{parent && <select aria-label="篩選驗收分組" className={INPUT} value={group} onChange={event => setGroup(event.target.value)}><option value="all">全部分組</option>{GROUPS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select>}</div>
      {loading ? <p role="status" className="py-8">正在載入教案…</p> : parent ? GROUPS.filter(item => group === 'all' || group === item.key).map(item => <details key={item.key} open className="rounded-lg border border-black-200 bg-white"><summary className="cursor-pointer px-4 py-3 text-[15px] font-semibold">{item.label}・{visible.filter(plan => phase(plan) === item.key).length} 份</summary>{table(visible.filter(plan => phase(plan) === item.key))}</details>) : table(visible)}
      {round==="final" && progress?.submitted && !locked && <p>總驗補送僅包含新納入且最近一次初驗公告通過的教案，既有送件維持不變。</p>}
      {closed && !locked && <p role="status" className="rounded-lg bg-black-100 p-4">{label}送件已截止，請聯絡教案組長確認全期時程。</p>}
      {parent && !locked && !closed && <div className="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-lg border border-black-200 bg-white p-4 shadow-lg"><p className="text-[14px]">{supplement?'可補送':'本輪送出'} <b>{included.length}</b> 份・已驗收 {plans.filter(plan => phase(plan) === 'completed').length} 份・不參與 {excludedCount} 份</p><button type="button" className={BTN_PRIMARY} disabled={working || loading || !included.length} onClick={() => setConfirm(true)}>{supplement?'補送':'送出'}{family?.family_name}家{label}</button></div>}
    </>}
    <Dialog open={confirm} title={`確認${round==="final" && progress?.submitted?"補送":"送出"}${family?.family_name}家${label}`} onClose={() => { if (!working) setConfirm(false); }} busy={working} footer={<><button className={BTN} disabled={working} onClick={() => setConfirm(false)}>返回修改</button><button className={BTN_PRIMARY} disabled={closed || working || !included.length || (round === 'final' && included.some(plan => !plan.revision?.sheet || !plan.revision?.slide))} onClick={() => void submit()}>確認並送出</button></>}>
      {closed && <p role="alert" className="text-status-alert">送件已截止，本次未送出。</p>}
      {included.some(p=>p.pending_feedback) && <p className="mb-2 text-status-alert">仍有未處理回饋，可以繼續送件。</p>}
      <p className="mb-4 rounded-lg bg-status-alert-bg p-3 text-[14px] text-status-alert">送出後無法撤回；以下教案與檔案會凍結為本輪驗收版本。</p><ul className="space-y-3 text-[15px]">{included.map(plan => <li key={plan.plan_id} className="border-b border-black-200 pb-2"><b>{plan.tp_name}</b><p className="text-[13px] text-black-500">{plan.writer_names.join('、')}{round === 'final' && (!plan.revision?.sheet || !plan.revision?.slide) ? '・缺少總驗教案紙或投影片，請撰寫者先上傳修改版' : ''}</p></li>)}</ul><p className="mt-4 text-[13px] text-black-500">其他 {plans.length - included.length} 份不會送驗。</p>{round === 'final' && <p className="mt-3 text-[13px] text-black-700">請核對初驗回饋處理情況；尚未處理的回饋不會阻擋送件。</p>}{error && <p role="alert" className="mt-3 text-status-alert">{error}</p>}
    </Dialog>
    {revision && termId && <FinalRevisionDialog label={round==='initial'?'補驗':'總驗'} planId={revision.plan_id} title={revision.tp_name} termId={termId} locked={uploadLocked && revision.scope_included} onClose={() => setRevision(null)} onSaved={reload} />}
    <TeachingPlanDetailModal open={!!detail} plan={detail} onClose={() => setDetail(null)} />
  </div>;
}
