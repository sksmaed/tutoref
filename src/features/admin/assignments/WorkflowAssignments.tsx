'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { StatusChip } from '@/features/review-shared/StatusChip';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';
import { fetchAllJobs, saveAssignments, type ReviewJobRow } from '@/services/review';
import { automaticAssignments, fetchReviewerPool, type ReviewerPerson } from '@/services/workflow';
import type { Round } from '@/features/review-shared/types';

type Picks = Record<string, string[]>;
export function WorkflowAssignments({ number=1, termId, round, published, progressOnly = false, onChanged, onPublish }: { number?:number; termId: string; round: Round; published: boolean; progressOnly?: boolean; onChanged: () => Promise<void>; onPublish: () => void }) {
  const [jobs, setJobs] = useState<ReviewJobRow[]>([]), [people, setPeople] = useState<ReviewerPerson[]>([]), [picks, setPicks] = useState<Picks>({});
  const [loading, setLoading] = useState(true), [editing, setEditing] = useState(false), [view, setView] = useState<'plan' | 'reviewer'>('plan');
  const [working, setWorking] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''), [count, setCount] = useState(2);
  const [selected, setSelected] = useState<string[]>([]), [batch, setBatch] = useState(false), [batchPeople, setBatchPeople] = useState<string[]>([]), [batchMode, setBatchMode] = useState('add');
  const [confirm, setConfirm] = useState(false);
  const reload = useCallback(async () => {
    setLoading(true);
    try { const [rows, reviewers] = await Promise.all([fetchAllJobs(termId, round), fetchReviewerPool(termId)]); setJobs(rows.filter(row=>row.round_no===number)); setPeople(reviewers); setPicks(Object.fromEntries(rows.map(job => [job.id, job.assignments.map(item => item.reviewer_id)]))); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : '無法載入分配清單'); }
    finally { setLoading(false); }
  }, [termId, round, number]);
  useEffect(() => { void reload(); }, [reload]);
  const peopleById = new Map(people.map(person => [person.user_id, person]));
  const changes = useMemo(() => jobs.filter(job => JSON.stringify([...job.assignments.map(item => item.reviewer_id)].sort()) !== JSON.stringify([...(picks[job.id] ?? [])].sort())), [jobs, picks]);
  useEffect(() => { if (!published || changes.length || working || confirm) return; const timer = setInterval(() => void reload(), 10_000); return () => clearInterval(timer); }, [published, changes.length, working, confirm, reload]);
  const loads = people.map(person => ({ ...person, total: jobs.filter(job => picks[job.id]?.includes(person.user_id)).length }));
  const sameFamily = (job: ReviewJobRow, person?: ReviewerPerson) => person?.families.some(family => family.name === job.family);
  const warnings = jobs.filter(job => picks[job.id]?.some(id => peopleById.get(id) && sameFamily(job, peopleById.get(id)!)));
  const allAssigned = jobs.length > 0 && jobs.every(job => picks[job.id]?.length);
  async function persist() {
    const items: { job_id: string; slot_label: string; reviewer_id: string | null }[] = [];
    for (const job of changes) {
      const desired = picks[job.id] ?? [];
      const kept = job.assignments.filter(item => desired.includes(item.reviewer_id));
      const occupied = new Set(kept.map(item => item.slot_label));
      for (const item of job.assignments.filter(item => !desired.includes(item.reviewer_id))) items.push({ job_id: job.id, slot_label: item.slot_label, reviewer_id: null });
      for (const id of desired.filter(id => !kept.some(item => item.reviewer_id === id))) {
        let index = 0, slot = 'A';
        while (occupied.has(slot)) { index++; slot = index < 26 ? String.fromCharCode(65 + index) : `R${index + 1}`; }
        occupied.add(slot); items.push({ job_id: job.id, slot_label: slot, reviewer_id: id });
      }
    }
    for (let start = 0; start < items.length; start += 200) await saveAssignments(termId, items.slice(start, start + 200));
  }
  async function save(confirmed = false) {
    if (!allAssigned) { setError('每份教案至少需要一位驗收者，請補齊後再儲存'); return; }
    if (!confirmed && (published || warnings.length)) { setConfirm(true); return; }
    setWorking(true); setError('');
    try { await persist(); await reload(); await onChanged(); setEditing(false); setConfirm(false); setNotice(published ? '已更新分配，並通知受影響的驗收者。' : '分配已儲存，可以發布驗收任務。'); }
    catch (err) { setError(err instanceof Error ? err.message : '儲存失敗，請重試'); }
    finally { setWorking(false); }
  }
  async function automatic(mode: 'fill' | 'balance' | 'reuse') {
    setWorking(true); setError('');
    try {
      if (!published) await persist();
      const result = await automaticAssignments(termId, round, mode, count, number);
      if (result.suggestions) {
        const suggestions=result.suggestions;
        const additions=jobs.filter(job=>!job.assignments.length && !picks[job.id]?.length && suggestions[job.id]?.length);
        setPicks(previous=>({...previous,...Object.fromEntries(additions.map(job=>[job.id,suggestions[job.id]]))}));
        setNotice(`已為 ${additions.length} 份新增教案產生建議，既有任務保持原樣。儲存後才會開放任務並通知。`+
          result.unfilled.map(item=>`${item.name} 僅能分配 ${item.assigned}/${item.requested} 人。`).join(''));
        return;
      }
      if(published) throw new Error('輪次已變更，請重新整理');
      await reload(); await onChanged(); setEditing(false); setNotice(result.unfilled.length ? `已分配；${result.unfilled.map(item => `${item.name} 只能分配 ${item.assigned}/${item.requested} 人`).join('、')}，請手動確認。` : '已更新自動分配，手動調整的教案保持原樣。'); }
    catch (err) { setError(err instanceof Error ? err.message : '自動分配失敗'); }
    finally { setWorking(false); }
  }
  function applyBatch() {
    const skipped: string[] = [];
    const next = { ...picks };
    for (const job of jobs.filter(job => selected.includes(job.id))) {
      const accepted = batchPeople.filter(id => !job.writer_ids.includes(id));
      if (accepted.length !== batchPeople.length) skipped.push(job.tp_name);
      const values = batchMode === 'add' ? [...new Set([...(picks[job.id] ?? []), ...accepted])] : accepted;
      if (values.length) next[job.id] = values;
    }
    setPicks(next); setBatch(false); setSelected([]); setNotice(skipped.length ? `已套用，以下教案略過撰寫者本人：${skipped.join('、')}` : '已套用批量分配；確認後請儲存分配。');
  }
  if (loading && !jobs.length) return <p role="status" className="py-8">正在載入分配…</p>;
  const editable = editing || published;
  return <div className="space-y-4 font-['Noto_Sans_TC']">
    <p className="rounded-lg bg-white p-4 text-[14px] leading-6">{progressOnly ? '已完成的驗收在組長鎖定結果前仍可修改。驗收中表示已暫存。' : published ? '任務已發布。自動與平均分配只建議尚未指派的新教案，儲存後才釋出。移除已暫存的人會使原分配的草稿失效，系統會通知受影響的人。' : '每份教案至少一位驗收者。自動分配避開作者本人與同家；同家可手動指派，系統只提醒。手動教案不會被自動分配移動。'}</p>
    {notice && <p role="status" className="rounded-lg bg-primary-100 p-3 text-[14px]">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}
    {warnings.length > 0 && <p className="rounded-lg bg-primary-100 p-3 text-[14px] text-primary-900">{warnings.length} 份教案有同家驗收，可以儲存與發布；請核對手動指派是否正確。</p>}
    <div className="rounded-lg border border-black-200 bg-white p-4"><h3 className="mb-3 text-[15px] font-semibold">驗收者工作量</h3><div className="flex flex-wrap gap-2">{loads.map(person => <span key={person.user_id} className="rounded border border-black-200 px-3 py-1 text-[14px]">{person.name} <b>{person.total}</b> 份</span>)}</div></div>
    <div className="flex flex-wrap items-center gap-2"><button className={view === 'plan' ? BTN_PRIMARY : BTN} onClick={() => setView('plan')}>依教案檢視</button><button className={view === 'reviewer' ? BTN_PRIMARY : BTN} onClick={() => setView('reviewer')}>依驗收者檢視</button><span className="flex-1" />{<>
      {!published && !editing && <button className={BTN} onClick={() => setEditing(true)}>編輯分配</button>}
      {!progressOnly && (published || editing) && <><label className="flex items-center gap-2 text-[14px]">每份人數<input aria-label="自動分配每份人數" type="number" min={1} step={1} className="w-16 rounded border border-black-200 px-2 py-2" value={count} disabled={working} onChange={event => setCount(Math.max(1, Math.floor(Number(event.target.value) || 1)))} /></label>{round === 'final' && <button className={BTN} disabled={working} onClick={() => void automatic('reuse')}>沿用初驗分配</button>}<button className={BTN} disabled={working} onClick={() => void automatic('fill')}>自動分配</button><button className={BTN} disabled={working} onClick={() => void automatic('balance')}>平均分配</button><button className={BTN} disabled={working} onClick={() => { setPicks(Object.fromEntries(jobs.map(job => [job.id, job.assignments.map(item => item.reviewer_id)]))); setEditing(false); setNotice(''); }}>取消編輯</button></>}
      {(editing || published) && <button className={BTN_PRIMARY} disabled={working || !changes.length || !allAssigned} onClick={() => void save()}>{published ? '儲存並通知' : '儲存分配'}</button>}
      {!published && !editing && <button className={BTN_PRIMARY} disabled={!allAssigned || changes.length > 0 || working} onClick={onPublish}>發布驗收任務</button>}
    </>}</div>
    {editing && !published && !progressOnly && <div className="flex items-center justify-between rounded-lg border border-primary-300 bg-primary-100 p-3 text-[14px]"><span>已選 {selected.length} 份教案</span><button className={BTN_PRIMARY} disabled={!selected.length} onClick={() => { setBatchPeople([]); setBatch(true); }}>批量指派</button></div>}
    <div className={TABLE_WRAP}><table className={`${TABLE} text-[15px]`}><thead><tr>{view === 'plan' ? <>{editing && !published && <th className={TH}><input aria-label="選取全部送驗教案" type="checkbox" checked={jobs.length > 0 && selected.length === jobs.length} onChange={event => setSelected(event.target.checked ? jobs.map(job => job.id) : [])} /></th>}{['教案', '家別', '驗收者與狀態', '人數／標準'].map(text => <th key={text} className={TH}>{text}</th>)}</> : ['驗收者', '所屬家別', '份數', '已完成', '驗收中', '待驗收', '教案'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead>
      <tbody>{view === 'plan' ? jobs.map(job => <tr key={job.id} className={TR}>{editing && !published && <td className={TD}><input type="checkbox" aria-label={`選取 ${job.tp_name}`} checked={selected.includes(job.id)} onChange={event => setSelected(event.target.checked ? [...selected, job.id] : selected.filter(id => id !== job.id))} /></td>}<td className={TD}><p className="font-medium">{job.tp_name}</p><p className="text-[12px] text-black-500">{job.grade}・{job.duration} 分鐘{job.assignment_manual ? '・手動' : ''}</p></td><td className={TD}>{job.family}</td><td className={TD}>{editable ? <div className="grid gap-x-4 gap-y-1 md:grid-cols-2">{people.map(person => {
        const assignment = job.assignments.find(item => item.reviewer_id === person.user_id);
        const author = job.writer_ids.includes(person.user_id), done = !!assignment?.submitted;
        return <label key={person.user_id} className={`flex items-start gap-2 py-1 text-[14px] ${author ? 'text-black-400' : sameFamily(job, person) ? 'text-primary-900' : ''}`}><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" disabled={working || author || job.frozen || (published && done)} checked={(picks[job.id] ?? []).includes(person.user_id)} onChange={event => setPicks({ ...picks, [job.id]: event.target.checked ? [...(picks[job.id] ?? []), person.user_id] : (picks[job.id] ?? []).filter(id => id !== person.user_id) })} /><span>{person.name}<small className="block text-[12px]">{author ? '作者本人，不可驗收' : done ? '已完成，不能移除' : assignment?.drafting ? '已暫存，移除會作廢草稿' : sameFamily(job, person) ? '同家教案，可手動指派' : person.families.map(item => item.name).join('、')}</small></span></label>;
      })}</div> : <div className="flex flex-wrap gap-2">{(picks[job.id] ?? []).map(id => { const assignment = job.assignments.find(item => item.reviewer_id === id); return <span key={id} className="rounded border border-black-200 p-2 text-[14px]">{peopleById.get(id)?.name ?? id}{sameFamily(job, peopleById.get(id)) && <small className="ml-1 text-primary-900">同家</small>}<span className="ml-2"><StatusChip status={assignment?.submitted ? '已完成' : assignment?.drafting ? '驗收中' : '待驗收'} /></span></span>; })}{!(picks[job.id] ?? []).length && <span className="text-status-alert">尚未指派</span>}</div>}</td><td className={TD}>{picks[job.id]?.length ?? 0} 人<p className="text-[12px] text-black-500">v{job.rubric_version ?? '待分配'}</p></td></tr>) : loads.map(person => {
        const assigned = jobs.filter(job => picks[job.id]?.includes(person.user_id));
        const done = assigned.filter(job => job.assignments.some(item => item.reviewer_id === person.user_id && item.submitted)).length;
        const drafting = assigned.filter(job => job.assignments.some(item => item.reviewer_id === person.user_id && item.drafting && !item.submitted)).length;
        return <tr key={person.user_id} className={TR}><td className={TD}>{person.name}</td><td className={TD}>{person.families.map(item => item.name).join('、')}</td><td className={TD}>{assigned.length}</td><td className={TD}>{done}</td><td className={TD}>{drafting}</td><td className={TD}>{assigned.length - done - drafting}</td><td className={TD}>{assigned.map(job => <p key={job.id}>{job.tp_name}{sameFamily(job, person) ? '（同家）' : ''}</p>)}</td></tr>;
      })}</tbody></table>{!jobs.length && <p className="p-8 text-center text-black-500">尚無本輪送驗教案。</p>}</div>
    <Dialog open={batch} title="批量指派驗收者" onClose={() => setBatch(false)} footer={<><button className={BTN} onClick={() => setBatch(false)}>取消</button><button className={BTN_PRIMARY} disabled={!batchPeople.length} onClick={applyBatch}>套用</button></>}><div className="mb-4 flex gap-3"><label><input type="radio" checked={batchMode === 'add'} onChange={() => setBatchMode('add')} /> 加入這些人</label><label><input type="radio" checked={batchMode === 'replace'} onChange={() => setBatchMode('replace')} /> 取代為這些人</label></div><div className="space-y-2">{people.map(person => <label key={person.user_id} className="flex items-center gap-3 rounded-lg border border-black-200 p-3"><input type="checkbox" checked={batchPeople.includes(person.user_id)} onChange={event => setBatchPeople(event.target.checked ? [...batchPeople, person.user_id] : batchPeople.filter(id => id !== person.user_id))} />{person.name}<span className="ml-auto text-[13px] text-black-500">{person.families.map(item => item.name).join('、')}</span></label>)}</div><p className="mt-3 text-[13px] text-black-500">撰寫者本人會略過該份教案；同家的人可以套用，表格會提醒。</p></Dialog>
    <Dialog open={confirm} title={published ? '更新已發布的分配？' : '有同家驗收，仍要儲存？'} onClose={() => setConfirm(false)} busy={working} footer={<><button className={BTN} disabled={working} onClick={() => setConfirm(false)}>返回檢查</button><button className={BTN_PRIMARY} disabled={working} onClick={() => void save(true)}>{published ? '更新並通知' : '仍要儲存'}</button></>}><p className="text-[15px] leading-7">{published ? '只會變更尚未完成的驗收者；被移除者的草稿失效，新增與移除的人會收到站內通知與 Email。' : '同家驗收只提醒，不會阻擋儲存與發布。'}</p>{warnings.map(job => <p key={job.id} className="mt-2 text-[14px] text-primary-900">{job.tp_name}・{job.family}家</p>)}{error && <p role="alert" className="mt-3 text-status-alert">{error}</p>}</Dialog>
  </div>;
}
