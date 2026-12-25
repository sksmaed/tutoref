'use client';

import { useCallback, useEffect, useState } from 'react';
import { ProposalUpload } from './ProposalUpload';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { useTermContext } from '@/features/review-shared/useTermContext';
import type { Round } from '@/features/review-shared/types';
import { EMPTY_FINAL, EMPTY_INITIAL, WorkflowFinalForm, WorkflowInitialForm } from '@/features/review-tasks/WorkflowReviewForm';
import { bootstrapRubric, createRubricVersion, fetchAllJobs, fetchRubrics, type FinalRecordPayload, type InitialReviewPayload, type RubricRow, type RubricSnapshot } from '@/services/review';
import { discardRubricDraft, fetchRubricDraft, importRubricDocument, saveRubricDraft, type RubricImport } from '@/services/workflow';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH } from '@/lib/table-styles';

type Item = { id: string; label: string; category: string; section: string; deduction_value: number | string };
type Draft = { title: string; items: Item[]; scoring: Record<string, number | string>; source: string; source_details: Record<string, string>[] };
const SCORING = [{ key: 'base_score', label: '總分（自動加總）' }, { key: 'potential_excellent_threshold', label: '潛力優良（大於）' }, { key: 'pass_min_score', label: '通過（大於或等於）' }, { key: 'discussion_min_score', label: '待討論（大於或等於）' }];
const INPUT = 'w-full min-w-0 rounded-lg border border-black-200 bg-white px-3 py-2 text-[14px] focus:border-primary-900';
const DEFAULT_SCORE = { base_score: 32, potential_excellent_threshold: 30, pass_min_score: 25, discussion_min_score: 20 };
function normalize(content: Record<string, unknown>, source: string, details: Record<string, string>[] = []): Draft {
  const items = Array.isArray(content.items) ? content.items : Array.isArray(content.check_items) ? content.check_items : Array.isArray(content.final_check_items) ? content.final_check_items : [];
  return { title: String(content.title ?? ''), scoring: typeof content.scoring === 'object' && content.scoring ? content.scoring as Record<string, string | number> : DEFAULT_SCORE, source, source_details: details,
    items: items.filter(item => item && typeof item === 'object').map(item => ({ id: String(item.id ?? crypto.randomUUID()), label: String(item.label ?? ''), category: String(item.category ?? ''), section: String(item.section ?? '教案紙'), deduction_value: item.deduction_value ?? 1 })) };
}
// 只重算編輯中的初驗草稿，已採用版本及分配快照沿用原分數。
function withTotal(draft: Draft, kind: Round): Draft {
  if (kind !== 'initial') return draft;
  const tenths = draft.items.reduce((sum, item) => {
    const value = Number(item.deduction_value);
    return sum + (Number.isFinite(value) && value > 0 ? Math.round(value * 10) : 0);
  }, 0);
  return { ...draft, scoring: { ...draft.scoring, base_score: tenths / 10 } };
}

function snapshot(draft: Draft, kind: Round, version: number): RubricSnapshot {
  return { rubric_kind: kind, version, title: draft.title, scoring: kind === 'initial' ? Object.fromEntries(SCORING.map(item => [item.key, String(draft.scoring[item.key] ?? '')])) as unknown as RubricSnapshot['scoring'] : undefined,
    check_items: kind === 'initial' ? draft.items.map((item, index) => ({ id: item.id, label: item.label, description: '', category: item.category, deduction_value: String(item.deduction_value), sort_order: index })) : [],
    final_check_items: kind === 'final' ? draft.items.map((item, index) => ({ id: item.id, label: item.label, description: '', section: item.section, sort_order: index })) : [] };
}

export function RubricWorkbench() {
  const { context, can } = useTermContext(), termId = context?.current_term?.id;
  const [kind, setKind] = useState<Round>('initial'), [mode, setMode] = useState<'current' | 'edit' | 'import'>('current');
  const [rubrics, setRubrics] = useState<RubricRow[]>([]), [draft, setDraft] = useState<Draft | null>(null), [stored, setStored] = useState(false), [assigned, setAssigned] = useState(0);
  const [loading, setLoading] = useState(true), [working, setWorking] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [initial, setInitial] = useState<InitialReviewPayload>(EMPTY_INITIAL), [final, setFinal] = useState<FinalRecordPayload>(EMPTY_FINAL);
  const [adopt, setAdopt] = useState(false), [checked, setChecked] = useState(false), [discard, setDiscard] = useState(false);
  const [file, setFile] = useState<File | null>(null), [parsed, setParsed] = useState<RubricImport | null>(null), [reviewed, setReviewed] = useState(false);
  const current = rubrics.find(item => item.kind === kind), active = current?.versions.find(item => item.status === 'active') ?? current?.versions[0];
  const reload = useCallback(async () => {
    if (!termId) return;
    setLoading(true); setError('');
    try { const [rows, value, jobs] = await Promise.all([fetchRubrics(termId), can('rubric.manage') ? fetchRubricDraft(termId, kind) : null, can('review.manage') ? fetchAllJobs(termId, kind) : []]); setRubrics(rows); setDraft(value ? withTotal(normalize(value.content, value.source, value.source_details), kind) : null); setStored(!!value); setAssigned(jobs.filter(job => job.rubric_version !== null).length); }
    catch (err) { setError(err instanceof Error ? err.message : '無法取得驗收標準'); }
    finally { setLoading(false); }
  }, [termId, kind, can]);
  useEffect(() => { setMode('current'); setParsed(null); setFile(null); setInitial(EMPTY_INITIAL); setFinal(EMPTY_FINAL); void reload(); }, [reload]);
  async function bootstrap() {
    if (!termId) return; setWorking(true);
    try { await bootstrapRubric({ term_id: termId, kind }); await reload(); setNotice('已建立本期採用標準。'); }
    catch (err) { setError(err instanceof Error ? err.message : '建立失敗'); }
    finally { setWorking(false); }
  }
  function edit() {
    if (!draft && active) setDraft(withTotal(normalize({ ...active.content_snapshot }, '人工編輯'), kind));
    setMode('edit'); setError(''); setNotice('');
  }
  async function save(returnToCurrent = false) {
    if (!draft || !termId) return false; setWorking(true); setError('');
    try { await saveRubricDraft(termId, kind, { content: { title: draft.title, items: draft.items, scoring: kind === 'initial' ? draft.scoring : null }, source: draft.source, source_details: draft.source_details }); setStored(true); setNotice('草稿已儲存，尚未採用，不影響正在進行的驗收。'); if (returnToCurrent) setMode('current'); return true; }
    catch (err) { setError(err instanceof Error ? err.message : '草稿儲存失敗'); return false; }
    finally { setWorking(false); }
  }
  function updateItems(items: Item[]) {
    setNotice('');
    if (draft) setDraft(withTotal({ ...draft, items }, kind));
  }
  function validate() {
    if (!draft?.title.trim() || !draft.items.length) return '請填寫版本名稱，並至少保留一個檢核項目';
    if (draft.items.some(item => !item.label.trim() || !(kind === 'initial' ? item.category : item.section).trim())) return '每個檢核項目都需要類別與內容';
    if (kind === 'initial') {
      const values = SCORING.map(item => draft.scoring[item.key]);
      const [base, excellent, passed, discussion] = values.map(Number);
      if (values.some(value => value === '' || value === undefined) || [base, excellent, passed, discussion].some(value => !Number.isFinite(value) || value < 0 || value > 999.99) || !(base > excellent && excellent >= passed && passed > discussion)) return '請確認總分 ≤ 999.99，且總分 > 潛力優良門檻 ≥ 通過門檻 > 待討論門檻';
      if (draft.items.some(item => !Number.isFinite(Number(item.deduction_value)) || Number(item.deduction_value) <= 0 || Number(item.deduction_value) > 99.5 || !Number.isInteger(Number(item.deduction_value) * 2))) return '每項扣分請填 0.5 到 99.5，以 0.5 分為單位';
    }
    return '';
  }
  async function adoptVersion() {
    if (!draft || !current) return; setWorking(true); setError('');
    try { await createRubricVersion({ rubric_id: current.id, kind, title: draft.title, description: draft.source, items: draft.items.map((item, index) => ({ label: item.label, category: item.category, section: item.section, deduction_value: kind === 'initial' ? Number(item.deduction_value) : null, sort_order: index })), scoring: kind === 'initial' ? Object.fromEntries(SCORING.map(item => [item.key, Number(draft.scoring[item.key])])) : null, activate: true }); await reload(); setAdopt(false); setMode('current'); setNotice('已採用新版本；已分配教案維持原版本。'); }
    catch (err) { setError(err instanceof Error ? err.message : '採用失敗，請重試'); }
    finally { setWorking(false); }
  }
  async function parse() {
    if (!file || !termId) return; setWorking(true); setError(''); setParsed(null); setReviewed(false);
    try { setParsed(await importRubricDocument(termId, kind, file)); }
    catch (err) { setError(err instanceof Error ? err.message : '企劃書解析失敗，請重試或使用人工編輯'); }
    finally { setWorking(false); }
  }
  const preview = mode === 'edit' && draft ? snapshot(draft, kind, (active?.version ?? 0) + 1) : active?.content_snapshot;
  const old = active ? normalize({ ...active.content_snapshot }, active.description ?? '') : null;
  const changeRows = draft && old ? [
    ...(old.title !== draft.title ? [{ label: '版本名稱', before: old.title, after: draft.title }] : []),
    ...(kind === 'initial' ? SCORING.filter(item => Number(old.scoring[item.key]) !== Number(draft.scoring[item.key])).map(item => ({ label: item.label, before: String(old.scoring[item.key]), after: String(draft.scoring[item.key]) })) : []),
    ...draft.items.flatMap(item => { const previous = old.items.find(value => value.id === item.id); const describe = (value: Item) => `${kind === 'initial' ? value.category : value.section}｜${value.label}${kind === 'initial' ? `（扣 ${value.deduction_value} 分）` : ''}`; return !previous ? [{ label: '新增項目', before: '—', after: describe(item) }] : describe(previous) !== describe(item) ? [{ label: '修改項目', before: describe(previous), after: describe(item) }] : []; }),
    ...old.items.filter(item => !draft.items.some(value => value.id === item.id)).map(item => ({ label: '移除項目', before: item.label, after: '移除' })),
  ] : [];
  if (loading) return <p role="status" className="py-8">正在載入驗收標準…</p>;
  return <div className="space-y-5 font-['Noto_Sans_TC']"><div className="flex gap-2">{(['initial', 'final'] as const).map(value => <button type="button" key={value} className={kind === value ? BTN_PRIMARY : BTN} disabled={working} onClick={async () => { if (mode !== 'edit' || await save()) setKind(value); }}>{value === 'initial' ? '初驗' : '總驗'}標準</button>)}</div>
    {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}{notice && <p role="status" className="rounded-lg bg-primary-100 p-3 text-[14px]">{notice}</p>}
    {!current ? <Card><p className="mb-4 text-[15px]">本期還沒有{kind === 'initial' ? '初驗' : '總驗'}標準。</p>{can('rubric.manage') && <button className={BTN_PRIMARY} disabled={working} onClick={() => void bootstrap()}>建立本期標準</button>}</Card> : mode === 'edit' && draft ? <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-[17px] font-semibold">編輯標準草稿・v{(active?.version ?? 0) + 1}</h2><button className={BTN} disabled={working} onClick={() => void save(true)}>返回檢視（保留草稿）</button></div>
      <Card><label className="block text-[14px] font-medium">版本名稱<input className={`${INPUT} mt-2`} maxLength={200} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label><p className="my-3 text-[13px] text-black-500">來源：{draft.source}；尚未採用，不影響本期驗收。</p>{kind === 'initial' && <div className="grid grid-cols-4 gap-3">{SCORING.map(item => <label key={item.key} className="text-[13px]">{item.label}<input type="number" min={0} step={0.5} readOnly={item.key === 'base_score'} className={`${INPUT} mt-2 read-only:bg-black-100`} value={draft.scoring[item.key] ?? ''} onChange={event => setDraft({ ...draft, scoring: { ...draft.scoring, [item.key]: event.target.value } })} /></label>)}</div>}</Card>
      <Card><div className="mb-3 flex items-center justify-between"><h3 className="text-[15px] font-semibold">檢核項目{kind === 'initial' && <span aria-live="polite" className="ml-3 text-primary-900">{draft.items.length} 項，共 {draft.scoring.base_score} 分</span>}</h3><button className={BTN} onClick={() => updateItems([...draft.items, { id: crypto.randomUUID(), label: '', category: '', section: '教案紙', deduction_value: 1 }])}>新增項目</button></div><div className={TABLE_WRAP}><table className={TABLE}><thead><tr><th className={`${TH} w-40`}>{kind === 'initial' ? '類別' : '判定對象'}</th><th className={TH}>條文內容</th>{kind === 'initial' && <th className={`${TH} w-32`}>扣分（每次 0.5）</th>}<th className={`${TH} w-20`}>操作</th></tr></thead><tbody>{draft.items.map((item, index) => <tr key={item.id}><td className={TD}>{kind === 'initial' ? <input aria-label={`第 ${index + 1} 項類別`} className={INPUT} maxLength={50} value={item.category} onChange={event => updateItems(draft.items.map(row => row.id === item.id ? { ...row, category: event.target.value } : row))} /> : <select className={INPUT} value={item.section} onChange={event => updateItems(draft.items.map(row => row.id === item.id ? { ...row, section: event.target.value } : row))}><option>教案紙</option><option>投影片</option></select>}</td><td className={TD}><textarea aria-label={`第 ${index + 1} 項內容`} className={INPUT} maxLength={150} value={item.label} onChange={event => updateItems(draft.items.map(row => row.id === item.id ? { ...row, label: event.target.value } : row))} /></td>{kind === 'initial' && <td className={TD}><input aria-label={`第 ${index + 1} 項扣分`} type="number" step={0.5} min={0.5} max={99.5} className={INPUT} value={item.deduction_value} onChange={event => updateItems(draft.items.map(row => row.id === item.id ? { ...row, deduction_value: event.target.value } : row))} /></td>}<td className={TD}><button className="text-[13px] text-status-alert" onClick={() => updateItems(draft.items.filter(row => row.id !== item.id))}>移除</button></td></tr>)}</tbody></table></div></Card>
    </> : mode === 'import' ? <>
      <div className="flex justify-between"><h2 className="text-[17px] font-semibold">匯入企劃書制定標準</h2><button className={BTN} disabled={working} onClick={() => setMode('current')}>返回本期標準</button></div><Card><ProposalUpload file={file} busy={working} onChange={(next) => {
        setFile(next); setParsed(null); setReviewed(false); setError('');
      }} onParse={() => void parse()} /></Card>
      {parsed && <Card><h3 className="mb-3 text-[15px] font-semibold">解析結果與來源核對</h3><div className={TABLE_WRAP}><table className={TABLE}><thead><tr>{['對應欄位', '文件出處', '原文'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{parsed.sources.map((source, index) => <tr key={index}><td className={TD}>{source.field}</td><td className={TD}>{source.location}</td><td className={`${TD} whitespace-pre-wrap`}>{source.quote}</td></tr>)}</tbody></table></div>{parsed.warnings?.length > 0 && <p className="mt-3 rounded-lg bg-primary-100 p-3 text-[14px]">待確認：{parsed.warnings.join('；')}</p>}<label className="my-4 flex items-start gap-3 text-[14px]"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" checked={reviewed} onChange={event => setReviewed(event.target.checked)} />我已核對來源與待確認項目，帶入草稿後會再檢查與修正。</label><button className={BTN_PRIMARY} disabled={!reviewed} onClick={() => { setDraft(withTotal(normalize(parsed.content, `企劃書匯入：${parsed.filename}`, parsed.sources), kind)); setMode('edit'); }}>帶入編輯器檢查與修正</button></Card>}
    </> : <>
      <Card><h2 className="text-[17px] font-semibold">{active?.title}・v{active?.version}</h2><p className="mt-2 text-[13px] text-black-500">{active?.description || current.description}・{active?.published_at ? new Date(active.published_at).toLocaleString('zh-TW') : '尚未採用'}</p><p className="mt-3 text-[14px]">{kind === 'initial' ? '底分減去未達標項目扣分，最低 0 分；分數門檻只是參考，最終結果由教案組決定。' : '總驗分別判定教案紙與投影片通過／未通過，未通過需填理由；學習單與教案紙一起判定。'}</p></Card>
      {can('rubric.manage') && <div className="flex flex-wrap gap-3"><button className={BTN_PRIMARY} onClick={edit}>{stored ? '繼續編輯草稿' : '以目前版本建立草稿'}</button><button className={BTN} onClick={() => { setMode('import'); setFile(null); setReviewed(false); setParsed(null); setNotice(''); setError(''); }}>匯入企劃書</button></div>}
    </>}
    {preview && mode !== 'import' && <Card><h3 className="mb-2 text-[17px] font-semibold">驗收者表單預覽</h3><p className="mb-4 text-[13px] text-black-500">可試著勾選，不會產生驗收紀錄；已分配的 {assigned} 份教案維持各自原版本。</p>{kind === 'initial' ? <WorkflowInitialForm rubric={preview} value={initial} onChange={setInitial} preview /> : <WorkflowFinalForm rubric={preview} value={final} onChange={setFinal} preview />}</Card>}
    {mode === 'edit' && draft && <div className="flex justify-end gap-3"><button className={BTN} disabled={working} onClick={() => setDiscard(true)}>捨棄草稿</button><button className={BTN} disabled={working} onClick={() => void save()}>儲存草稿</button><button className={BTN_PRIMARY} disabled={working} onClick={() => { const message = validate(); if (message) setError(message); else { setChecked(false); setAdopt(true); } }}>檢查變更並採用</button></div>}
    {mode === 'edit' && error && !adopt && <p className="text-right text-sm text-status-alert">{error}</p>}
    {mode === 'current' && current && <Card><h3 className="mb-2 text-[15px] font-semibold">版本紀錄</h3><ul className="space-y-2 text-[14px]">{current.versions.map(version => <li key={version.id}>v{version.version}・{version.title}・{version.status === 'active' ? '本期採用' : version.status === 'draft' ? '草稿' : '歷史版本'}</li>)}</ul></Card>}
    <Dialog open={adopt} title="確認變更並採用新版本" size="lg" busy={working} onClose={() => setAdopt(false)} footer={<><button className={BTN} disabled={working} onClick={() => setAdopt(false)}>返回草稿</button><button className={BTN_PRIMARY} disabled={working || !checked} onClick={() => void adoptVersion()}>確認採用 v{(active?.version ?? 0) + 1}</button></>}><div className={TABLE_WRAP}><table className={TABLE}><thead><tr>{['項目', '變更前', '變更後'].map(text => <th key={text} className={TH}>{text}</th>)}</tr></thead><tbody>{changeRows.map((row, index) => <tr key={index}><td className={TD}>{row.label}</td><td className={TD}>{row.before}</td><td className={TD}>{row.after}</td></tr>)}</tbody></table>{!changeRows.length && <p className="p-4 text-[14px] text-black-500">內容未變更，仍會建立一個新版本。</p>}</div><p className="my-4 rounded-lg bg-primary-100 p-3 text-[14px]">已分配 {assigned} 份教案維持原版本；之後新分配的教案才採用 v{(active?.version ?? 0) + 1}。</p><label className="flex items-start gap-3 text-[14px]"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" checked={checked} onChange={event => setChecked(event.target.checked)} />我已核對變更，確認新版本只用於之後新分配的教案。</label>{error && <p role="alert" className="mt-3 text-status-alert">{error}</p>}</Dialog>
    <Dialog open={discard} title="捨棄草稿？" onClose={() => setDiscard(false)} busy={working} size="sm" footer={<><button className={BTN} disabled={working} onClick={() => setDiscard(false)}>取消</button><button className={BTN_PRIMARY} disabled={working} onClick={async () => { if (!termId) return; setWorking(true); try { await discardRubricDraft(termId, kind); setDraft(null); setStored(false); setDiscard(false); setMode('current'); } catch (err) { setError(err instanceof Error ? err.message : '無法捨棄草稿'); } finally { setWorking(false); } }}>捨棄</button></>}><p>草稿將清除，本期採用的標準不受影響。</p></Dialog>
  </div>;
}
