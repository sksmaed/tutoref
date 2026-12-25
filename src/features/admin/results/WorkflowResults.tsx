'use client';

import { useTermContext } from "@/features/review-shared/useTermContext";
import { useCallback, useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { StatusChip } from '@/features/review-shared/StatusChip';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';
import { openRemedial, publishCorrection, unlockDecision, batchDecision, fetchJobReviews, fetchResults, type JobReviewRow, type ResultRow } from '@/services/review';
import type { Round } from '@/features/review-shared/types';

const BAND: Record<string, string> = { potential_excellent: '潛力優良', pass: '通過', discussion: '待討論', fail: '未通過' };
export function WorkflowResults({ number=1, termId, round, onChanged, onPublish }: { number?:number; termId: string; round: Round; onChanged: () => Promise<void>; onPublish: () => void }) {
  const {can}=useTermContext();
  const [preview, show] = useState<{row:ResultRow;key:string}|null>(null);
  async function notify() {
    if (!preview) return;
    setWorking(true);
    try {
      await publishCorrection(preview.row, preview.key);
      await reload(); await onChanged(); show(null); setNotice('更正公告已發布。');
    } catch (err) { setError(err instanceof Error ? err.message : '發布失敗'); }
    finally { setWorking(false); }
  }
  const [editing, edit] = useState<ResultRow | null>(null);
  const [reason, explain] = useState('');
  async function unlock() {
    if (!editing || !reason.trim()) return;
    setWorking(true);
    try {
      await unlockDecision(editing.job_id, reason.trim());
      await reload(); await onChanged(); setNotice('請更正最終結果並重新鎖定。驗收內容仍維持鎖定。');
    } catch (err) { setError(err instanceof Error ? err.message : '解鎖失敗'); }
    finally { edit(null); setWorking(false); }
  }
  const [rows, setRows] = useState<ResultRow[]>([]), [selected, setSelected] = useState<string[]>([]), [decision, setValue] = useState<'passed' | 'remedial'>('passed');
  const [loading, setLoading] = useState(true), [working, setWorking] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false), [reviews, setReviews] = useState<JobReviewRow[] | null>(null), [reviewTitle, setReviewTitle] = useState('');
  const reload = useCallback(async () => { setLoading(true); try { setRows((await fetchResults(termId, round)).filter(row=>row.round_no===number)); setError(''); } catch (err) { setError(err instanceof Error ? err.message : '無法取得結果'); } finally { setLoading(false); } }, [termId, round, number]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { if (working || confirm) return; const timer = setInterval(() => void reload(), 10_000); return () => clearInterval(timer); }, [working, confirm, reload]);
  const unlocked = rows.filter(row => row.final_decision?.result_state !== 'locked');
  const ready = selected.length ? unlocked.filter(row => selected.includes(row.job_id)) : unlocked;
  const allLocked = rows.length > 0 && rows.every(row => row.final_decision?.result_state === 'locked');
  const published = rows.length > 0 && rows.every(row => row.result_published);
  async function apply(targets: ResultRow[], value?: 'passed' | 'remedial') {
    setWorking(true); setError(''); setNotice('');
    try {
      await batchDecision(targets.map(row => row.job_id), value);
      await reload(); await onChanged(); setSelected([]);
      setNotice(value ? `已設定 ${targets.length} 份結果，請確認後再鎖定。` : `已鎖定 ${targets.length} 份結果。`);
    } catch (err) { setError(err instanceof Error ? err.message : '處理失敗'); }
    finally { setConfirm(false); setWorking(false); }
  }
  async function showReviews(row: ResultRow) {
    setWorking(true);
    try { setReviews(await fetchJobReviews(row.job_id)); setReviewTitle(row.tp_name); }
    catch (err) { setError(err instanceof Error ? err.message : '無法讀取驗收內容'); }
    finally { setWorking(false); }
  }
  if (loading && !rows.length) return <p role="status" className="py-8">正在載入驗收結果…</p>;
  return <div className="space-y-4 font-['Noto_Sans_TC']">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-4"><p className="text-[14px] leading-6">{published ? '結果已公告。撰寫者與家長可以查看通過／補驗；驗收分數、驗收者姓名與內部備註不公開。' : allLocked ? '全部結果已鎖定，可以發布結果公告；公告前撰寫者與家長仍看不到結果。' : '先設定通過／補驗，再確認並鎖定。驗收者在鎖定前仍可修改；修改後需要重新確認。'} </p>{allLocked && !published && <button className={BTN_PRIMARY} onClick={onPublish}>發布結果公告</button>}</div>
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}{notice && <p role="status" className="rounded-lg bg-primary-100 p-3 text-[14px]">{notice}</p>}
    <div className="flex flex-wrap items-center gap-3 text-[14px]"><span>{rows.length} 份・{rows.length - unlocked.length} 份已鎖定</span><span className="flex-1" /><button className={BTN_PRIMARY} disabled={working || !ready.length} onClick={() => setConfirm(true)}>確認並鎖定結果（{ready.length}）</button></div>
    {unlocked.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary-300 bg-primary-100 p-3 text-[14px]"><span>已選 {selected.length} 份</span><select aria-label="批量最終結果" value={decision} onChange={event => setValue(event.target.value as typeof decision)} className="ml-auto rounded-lg border border-black-200 bg-white px-3 py-2"><option value="passed">通過</option><option value="remedial">補驗</option></select><button className={BTN_PRIMARY} disabled={working || !selected.length} onClick={() => void apply(rows.filter(row => selected.includes(row.job_id)), decision)}>套用</button></div>}
    <div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr><th className={TH}><input type="checkbox" aria-label="選取全部未鎖定結果" checked={unlocked.length > 0 && unlocked.every(row => selected.includes(row.job_id))} disabled={working || !unlocked.length} onChange={event => setSelected(event.target.checked ? unlocked.map(row => row.job_id) : [])} /></th>{['教案', '驗收者結果', ...(round === 'initial' ? ['平均加權分數', '系統篩選'] : []), '最終結果'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.job_id} className={`${TR} ${row.final_decision?.needs_reconfirmation ? 'bg-status-alert-bg' : ''}`}><td className={TD}><input type="checkbox" aria-label={`選取 ${row.tp_name}`} checked={selected.includes(row.job_id)} disabled={working || row.final_decision?.result_state === 'locked'} onChange={event => setSelected(event.target.checked ? [...selected, row.job_id] : selected.filter(id => id !== row.job_id))} /></td><td className={TD}><p className="font-medium">{row.tp_name}</p><p className="text-[12px] text-black-500">{row.family}家</p><button className="mt-2 text-[13px] text-primary-900 underline" disabled={working} onClick={() => void showReviews(row)}>查看驗收內容</button></td><td className={TD}>{round === 'initial' ? Object.entries(row.scores).map(([slot, score]) => <p key={slot}>驗收者 {slot}：{score}</p>) : Object.entries(row.records ?? {}).map(([slot, record]) => <p key={slot} className="text-[14px] leading-7">驗收者 {slot}・教案紙{record.sheet_result === 'passed' ? '通過' : '未通過'}／投影片{record.slide_result === 'passed' ? '通過' : '未通過'}</p>)}</td>{round === 'initial' && <><td className={TD}>{row.average === null ? '—' : Number(row.average).toFixed(1)}</td><td className={TD}>{BAND[row.band ?? ''] ?? '—'}</td></>}<td className={TD}><select aria-label={`${row.tp_name} 最終結果`} disabled={working || row.final_decision?.result_state === 'locked'} value={row.final_decision?.decision ?? ''} className="rounded-lg border border-black-200 bg-white px-3 py-2 text-[14px]" onChange={event => { if (event.target.value) void apply([row], event.target.value as 'passed' | 'remedial'); }}><option value="">未設定</option><option value="passed">通過</option><option value="remedial">補驗</option></select><div className="mt-2">{row.final_decision?.needs_reconfirmation ? <><button className="mr-2 text-primary-900 underline" disabled={working} onClick={() => void apply([row], row.final_decision!.decision as "passed" | "remedial")}>重新確認目前結果</button><StatusChip status="需重新確認" tone="alert" /><p className="mt-1 text-[12px] text-status-alert">驗收者已更新內容，請查看後重新選一次結果。</p></> : row.final_decision?.result_state === 'locked' ? <><StatusChip status="已鎖定" tone="locked" />{can("result.unlock") && !(round==='final' && published) && <button disabled={working} className={BTN} onClick={()=>{edit(row);explain('')}}>解鎖更正</button>}</> : row.final_decision ? <StatusChip status="待鎖定" tone="active" /> : null}</div>
      {row.public_value && <p>已公告：{row.public_value==='passed'?'通過':'補驗'}{row.public_value!==row.final_decision?.decision && '（更正尚未通知）'}</p>}
      {row.public_value && row.final_decision?.result_state==='locked' && row.final_decision.decision!==row.public_value && <button disabled={working} className={BTN_PRIMARY} onClick={()=>show({row,key:crypto.randomUUID()})}>發布更正公告</button>}
      {row.can_open && <button className={BTN_PRIMARY} disabled={working} onClick={async()=>{ if (!window.confirm(`將「${row.tp_name}」加入第 ${number+1} 輪初驗補驗？送件前不建立任務，加入後來源結果不能再解鎖。`)) return; setWorking(true); try { await openRemedial(row.job_id); await reload(); await onChanged(); setNotice(`已加入第 ${number+1} 輪，待家長送件。`); } catch(e){ setError(e instanceof Error?e.message:"開輪失敗"); } finally { setWorking(false); } }}>加入第 {number+1} 輪補驗</button>}
      {!!row.corrections.length && <details><summary className="cursor-pointer">更正紀錄（{row.corrections.length}）</summary>{row.corrections.map(c=><p key={c.at} className="max-w-xs whitespace-normal py-2 text-sm">{new Date(c.at).toLocaleString()} {c.actor} 解鎖：{c.reason}<br/>{c.old==='passed'?'通過':'補驗'} → {c.new?(c.new==='passed'?'通過':'補驗'):'更正中'} {c.locked_at && new Date(c.locked_at).toLocaleString()} {c.locked_by}</p>)}</details>}
      </td></tr>)}</tbody></table></div>
    <Dialog open={!!preview} title="確認發布更正公告" busy={working} onClose={()=>show(null)} footer={<button disabled={working} className={BTN_PRIMARY} onClick={()=>void notify()}>發布並寄送 Email</button>}>
      {preview && <><p>收件人：{preview.row.recipients.join('、')}</p><p className="my-4 rounded-lg bg-primary-100 p-4">{preview.row.tp_name}：{preview.row.public_value==='passed'?'通過 → 補驗':'補驗 → 通過'}<br/>如有疑問，請聯絡教案組。</p>{error && <p role="alert">{error}</p>}</>}
    </Dialog>
    <Dialog open={!!editing} title="解鎖更正" onClose={()=>edit(null)} busy={working} footer={<button className={BTN_PRIMARY} disabled={!reason.trim()||working} onClick={()=>void unlock()}>確認解鎖</button>}>
      <p>{editing?.tp_name}・只能修改最終結果，驗收者無法再修改。已公告的結果會維持到發布更正公告。</p>
      <label>解鎖理由（僅供管理者查閱）<textarea className="mt-2 w-full rounded-lg border p-3" value={reason} onChange={e=>explain(e.target.value)} /></label>
    </Dialog>
    <Dialog open={confirm} title={`確認並鎖定 ${ready.length} 份結果？`} onClose={() => setConfirm(false)} busy={working} footer={<><button className={BTN} disabled={working} onClick={() => setConfirm(false)}>返回檢查</button><button className={BTN_PRIMARY} disabled={working} onClick={() => void apply(ready)}>確認並鎖定結果</button></>}><p className="rounded-lg bg-status-alert-bg p-3 text-[15px] text-status-alert">鎖定後驗收內容將凍結，管理者更正結果須解鎖並填寫理由。鎖定不等於公開，仍須發布結果公告。</p><ul className="mt-4 space-y-2 text-[14px]">{ready.map(row => <li key={row.job_id}>{row.tp_name}：{!row.final_decision ? '未設定' : row.final_decision.decision === 'passed' ? '通過' : '補驗'}</li>)}</ul></Dialog>
    <Dialog open={reviews !== null} title={`驗收內容：${reviewTitle}`} onClose={() => setReviews(null)} size="lg"><div className="space-y-4">{reviews?.map(item => <section key={item.slot_label} className="rounded-lg border border-black-200 p-4 text-[14px] leading-7"><h3 className="mb-2 text-[15px] font-semibold">驗收者 {item.slot_label}・{item.reviewer_name}</h3>{item.score && <p>加權分數：{item.score}・{BAND[item.band ?? '']}</p>}{item.checked_items.map((check, index) => <p key={index}>{check.category}：{check.label}（−{check.deduction_value}）{check.reason ? `・${check.reason}` : ''}</p>)}{item.record && <p>教案紙：{item.record.sheet_result === 'passed' ? '通過' : '未通過'} {item.record.sheet_failed_reason}<br />投影片：{item.record.slide_result === 'passed' ? '通過' : '未通過'} {item.record.slide_failed_reason}</p>}{Object.entries(item.category_notes ?? {}).map(([category, note]) => <p key={category}>{category}: {note}</p>)}{item.record?.overall_comment && <p className="mt-2 whitespace-pre-wrap">{item.record.overall_comment}</p>}{item.overall_comment && <p className="mt-2 whitespace-pre-wrap">整體評語：{item.overall_comment}</p>}{item.private_note && <p className="mt-2 whitespace-pre-wrap rounded bg-black-100 p-2">內部備註（僅教案組）：{item.private_note}</p>}</section>)}</div></Dialog>
  </div>;
}
