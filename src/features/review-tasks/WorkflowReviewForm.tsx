'use client';

import { StatusChip } from '@/features/review-shared/StatusChip';
import type { FinalRecordPayload, InitialFeedbackRecap, InitialReviewPayload, RubricSnapshot } from '@/services/review';

const SECTION = 'overflow-hidden rounded-xl border border-black-200 bg-white';
const HEAD = 'bg-black-100/60 px-4 py-3 text-[15px] font-semibold';
const INPUT = 'mt-2 w-full rounded-lg border border-black-200 bg-white p-3 text-[14px] outline-none focus:border-primary-900 disabled:bg-black-100';
export const EMPTY_INITIAL: InitialReviewPayload = { checked_item_ids: [], item_reasons: {}, category_notes: {}, overall_comment: '', private_note: '' };
export const EMPTY_FINAL: FinalRecordPayload = { sheet_result: '', slide_result: '', sheet_failed_reason: '', slide_failed_reason: '', checklist: {}, feedback_checks: {}, overall_comment: '' };

export function initialScore(rubric: RubricSnapshot, value: InitialReviewPayload) {
  const scoring = rubric.scoring;
  if (!scoring) return { score: 0, raw: 0, band: '—', deducted: 0 };
  const deducted = (rubric.check_items ?? []).filter(item => value.checked_item_ids.includes(item.id)).reduce((total, item) => total + Number(item.deduction_value), 0);
  const raw = Number(scoring.base_score) - deducted, score = Math.max(0, Math.round(raw * 100) / 100);
  const band = score > Number(scoring.potential_excellent_threshold) ? '潛力優良' : score >= Number(scoring.pass_min_score) ? '通過' : score >= Number(scoring.discussion_min_score) ? '待討論' : '未通過';
  return { score, raw, band, deducted };
}

export function WorkflowInitialForm({ rubric, value, onChange, disabled = false, preview = false }: { rubric: RubricSnapshot; value: InitialReviewPayload; onChange: (value: InitialReviewPayload) => void; disabled?: boolean; preview?: boolean }) {
  const groups = [...new Set((rubric.check_items ?? []).map(item => item.category))];
  const score = initialScore(rubric, value);
  return <div className="space-y-4 text-[15px]">
    <p className="rounded-lg bg-primary-100 p-3 text-[14px] leading-6">勾選未達標項目，系統依固定扣分計算；沒有缺失的項目不需勾選。</p>
    <div className="sticky top-2 z-10 rounded-lg border border-primary-300 bg-primary-100 p-4"><div className="flex items-end justify-between gap-3"><div><p className="text-[13px] text-black-700">試算加權分數</p><p aria-live="polite" className="text-[30px] font-bold text-primary-900">{score.score}</p></div><StatusChip status={score.band} /></div><p className="mt-2 text-[13px] text-black-700">{rubric.scoring?.base_score} − {score.deducted} = {score.raw}{score.raw < 0 ? '，最低以 0 分計' : ''}</p></div>
    {groups.map(category => <section key={category} className={SECTION}><h3 className={HEAD}>{category}</h3><div className="space-y-2 p-4">{rubric.check_items?.filter(item => item.category === category).map(item => <label key={item.id} className="flex cursor-pointer items-start gap-3 py-1 leading-6"><input type="checkbox" disabled={disabled} className="mt-1 h-4 w-4 shrink-0 accent-primary-900" checked={value.checked_item_ids.includes(item.id)} onChange={event => onChange({ ...value, checked_item_ids: event.target.checked ? [...value.checked_item_ids, item.id] : value.checked_item_ids.filter(id => id !== item.id) })} /><span className="flex-1">{item.label}</span><span className="shrink-0 text-[13px] text-primary-900">−{item.deduction_value}</span></label>)}{!preview && <label className="block pt-2 text-[13px] text-black-700">補充說明（勾選時建議填寫）<textarea aria-label={`${category}補充說明`} disabled={disabled} className={INPUT} value={value.category_notes?.[category] ?? ''} onChange={event => onChange({ ...value, category_notes: { ...value.category_notes, [category]: event.target.value } })} /></label>}</div></section>)}
    {!preview && <section className={SECTION}><h3 className={HEAD}>其他參考回饋</h3><div className="space-y-4 p-4"><label className="block text-[14px]">整體評語（作者可見，選填）<textarea className={INPUT} disabled={disabled} value={value.overall_comment} onChange={event => onChange({ ...value, overall_comment: event.target.value })} /></label><label className="block text-[14px]">內部備註（只有教案組可見）<textarea className={INPUT} disabled={disabled} value={value.private_note} onChange={event => onChange({ ...value, private_note: event.target.value })} /></label></div></section>}
  </div>;
}

const IMPROVEMENTS = [{ key: 'improved', label: '已改善' }, { key: 'still_problem', label: '仍有問題' }, { key: 'accepted_partial', label: '接受部分修改說明' }, { key: 'accepted_unchanged', label: '接受不修改說明' }];
const FEEDBACK_STATUS: Record<string, string> = { todo: '待處理', changed: '已修改', partially_changed: '部分修改', not_changed: '不修改' };
export function WorkflowFinalForm({ rubric, value, onChange, feedback = [], disabled = false, preview = false }: { rubric: RubricSnapshot; value: FinalRecordPayload; onChange: (value: FinalRecordPayload) => void; feedback?: InitialFeedbackRecap[]; disabled?: boolean; preview?: boolean }) {
  const groups = [...new Set((rubric.final_check_items ?? []).map(item => item.section))];
  return <div className="space-y-4 text-[15px]">
    <p className="rounded-lg bg-primary-100 p-3 text-[14px] leading-6">總驗確認初驗問題是否改善，再分別判定教案紙與投影片；不重新計算初驗分數。學習單與教案紙一起判定。</p>
    <h3 className="font-semibold">初驗改善追蹤</h3>
    {preview ? <p className="rounded-lg bg-white p-4 text-[14px] text-black-500">實際驗收時會帶入這份教案的初驗回饋與作者處理狀態。</p> : !feedback.filter(item => !item.is_reference).length ? <p className="rounded-lg bg-white p-4 text-[14px] text-black-500">沒有需要追蹤的初驗回饋。</p> : feedback.filter(item => !item.is_reference).map(item => <section key={item.id} className={`${SECTION} p-4`}><div className="flex items-start justify-between gap-3"><h4 className="font-medium">{item.criterion || '初驗回饋'}</h4><StatusChip status={`作者：${FEEDBACK_STATUS[item.status] ?? item.status}`} /></div><p className="mt-2 text-[14px] leading-6">{item.body}</p>{item.responses.map((body, index) => <p key={index} className="mt-2 rounded bg-black-100 p-2 text-[13px]">作者說明：{body}</p>)}<label className="mt-3 flex flex-wrap items-center gap-2 text-[14px]">總驗確認<select aria-label={`改善確認 ${item.id}`} className="rounded-lg border border-black-200 bg-white px-3 py-2" disabled={disabled} value={value.feedback_checks?.[item.id] ?? ''} onChange={event => onChange({ ...value, feedback_checks: { ...value.feedback_checks, [item.id]: event.target.value } })}><option value="">請選擇</option>{IMPROVEMENTS.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}</select></label></section>)}
    <h3 className="font-semibold">教案紙與投影片檢核</h3>
    {groups.map(section => <section key={section} className={SECTION}><div className={`${HEAD} flex items-center justify-between gap-3`}><h4>{section}</h4>{!disabled && <button type="button" className="text-[13px] font-medium text-primary-900" onClick={() => onChange({ ...value, checklist: { ...value.checklist, ...Object.fromEntries((rubric.final_check_items ?? []).filter(item => item.section === section).map(item => [item.id, true])) } })}>本區全部通過</button>}</div><div className="space-y-2 p-4">{rubric.final_check_items?.filter(item => item.section === section).map(item => <label key={item.id} className="flex items-start gap-3 py-1 leading-6"><input type="checkbox" disabled={disabled} className="mt-1 h-4 w-4 shrink-0 accent-primary-900" checked={!!value.checklist?.[item.id]} onChange={event => onChange({ ...value, checklist: { ...value.checklist, [item.id]: event.target.checked } })} />{item.label}</label>)}</div></section>)}
    <h3 className="font-semibold">本輪驗收判定</h3>
    {(['sheet', 'slide'] as const).map(kind => <section key={kind} className={`${SECTION} p-4`}><div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-medium">{kind === 'sheet' ? '教案紙' : '投影片'}判定</h4><div className="flex gap-2">{(['passed', 'failed'] as const).map(result => <button key={result} type="button" disabled={disabled} aria-pressed={value[`${kind}_result`] === result} className={`rounded-lg border px-3 py-2 text-[14px] disabled:opacity-60 ${value[`${kind}_result`] === result ? 'border-primary-900 bg-primary-100 text-primary-900' : 'border-black-200 bg-white'}`} onClick={() => onChange({ ...value, [`${kind}_result`]: result })}>{result === 'passed' ? '通過' : '未通過'}</button>)}</div></div>{value[`${kind}_result`] === 'failed' && <label className="mt-3 block text-[14px]">未通過原因（必填）<textarea className={INPUT} disabled={disabled} value={value[`${kind}_failed_reason`] ?? ''} onChange={event => onChange({ ...value, [`${kind}_failed_reason`]: event.target.value })} /></label>}</section>)}
    {!preview && <label className="block text-[14px]">整體評語（作者可見，選填）<textarea className={INPUT} disabled={disabled} value={value.overall_comment ?? ''} onChange={event => onChange({ ...value, overall_comment: event.target.value })} /></label>}
  </div>;
}
