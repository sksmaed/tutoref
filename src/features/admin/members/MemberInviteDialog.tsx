'use client';
import { useEffect, useRef, useState } from 'react';
import { FileText, UploadCloud } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { previewRoster, type PreviewRow, type RosterInput, type RosterMember, type RosterPreview } from '@/services/members';
import type { FamilyRow } from '@/services/review';
import { MEMBER_INPUT, ROLE_OPTIONS, RolePairEditor } from './RolePairEditor';
import { RosterPreviewTable, type SelectedPreview } from './RosterPreviewTable';

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
const emptyPerson = (): RosterInput => ({ name: '', email: '', assignments: [{ family_id: '', role: '' }] });

export function MemberInviteDialog({ open, member, families, working, onClose, onSave, error }: {
  open: boolean; member: RosterMember | null; families: FamilyRow[]; working: boolean;
  onClose: () => void; onSave: (people: RosterInput[]) => Promise<boolean>; error: string;
}) {
  const [mode, setMode] = useState<'single' | 'batch'>('single');
  const [person, setPerson] = useState<RosterInput>(emptyPerson);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [rows, setRows] = useState<SelectedPreview[]>([]);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [rules, setRules] = useState({ parent: 'parent', writer: 'writer', reviewer: 'reviewer', assistant: 'reviewer' });
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setMode('single'); setFile(null); setPreview(null); setRows([]); setParseError('');
    setPerson(member ? { name: member.name, email: member.email, assignments: member.roles.map((role) => ({ role: role.role, family_id: role.role==='leader'?null:role.family_id ?? '' })) } : emptyPerson());
  }, [open, member]);
  const busy = working || parsing;
  const familyByName = new Map(families.map((family) => [family.name, family.id]));
  const selected = rows.filter((row) => row.selected);
  const selectedValid = selected.length > 0 && selected.every((row) => row.name.trim() && validEmail(row.email) && row.roles.length > 0 && familyByName.has(row.family));
  const singleValid = person.name.trim() && validEmail(person.email) && person.assignments.length > 0 && person.assignments.every((pair) => pair.role && (pair.role === 'leader' ? !pair.family_id : !!pair.family_id));
  function chooseFile(chosen: File | null) {
    setParseError(''); setPreview(null); setRows([]);
    if (chosen && !chosen.name.toLowerCase().endsWith('.xlsx')) { setParseError('請選擇 .xlsx 格式的通訊錄。'); setFile(null); return; }
    setFile(chosen);
  }
  function applyRules(row: PreviewRow): SelectedPreview {
    const mapped = new Set<string>();
    const duty = row.duty.replace(/\s/g, '');
    if (duty.includes('家長')) mapped.add(rules.parent);
    if (/舊生|新生/.test(duty)) mapped.add(rules.writer);
    if (duty.includes('老骨頭')) mapped.add(rules.reviewer);
    if (duty.includes('老師助理')) mapped.add(rules.assistant);
    const roles = [...mapped];
    return { ...row, roles, selected: roles.length > 0 && !!row.name.trim() && validEmail(row.email) };
  }
  async function loadPreview() {
    if (!file) return;
    setParsing(true); setParseError('');
    try { const result = await previewRoster(file); setPreview(result); setRows(result.rows.map(applyRules)); }
    catch (err) { setParseError(err instanceof Error ? err.message : '無法讀取通訊錄。'); }
    finally { setParsing(false); }
  }
  async function submit() {
    const people = mode === 'single' ? [{ ...person, assignments: person.assignments.map((pair) => ({ ...pair, family_id: pair.family_id || null })) }] : selected.map((row) => ({ name: row.name.trim(), email: row.email.trim(), assignments: row.roles.map((role) => ({ family_id: role==='leader'?null:familyByName.get(row.family)!, role })) }));
    if (await onSave(people)) onClose();
  }
  return <Dialog open={open} onClose={onClose} busy={busy} title={member ? '編輯成員' : preview ? '通訊錄匯入預覽' : '新增成員'} variant={preview ? 'default' : 'compact'} size={preview ? 'lg' : 'sm'} bodyClassName={preview ? 'flex overflow-hidden' : undefined} footer={<>
    {preview && <button type="button" className={BTN} disabled={busy} onClick={() => { setPreview(null); setRows([]); }}>返回選擇檔案</button>}
    {mode === 'single' || preview ? <button type="button" className={`${BTN_PRIMARY} ${!preview ? 'w-full justify-center' : ''}`} disabled={busy || !(mode === 'single' ? singleValid : selectedValid)} onClick={() => void submit()}>{working ? '處理中，請稍候…' : member ? '儲存' : preview ? `確認匯入並寄送授權信（${selected.length} 筆）` : '送出並寄送授權信'}</button> : <button type="button" className={`${BTN_PRIMARY} w-full justify-center`} disabled={busy || !file} onClick={() => void loadPreview()}>{parsing ? '解析中…' : '預覽名單'}</button>}
  </>}>
    <div className={`${preview ? 'flex min-h-0 min-w-0 flex-1 flex-col gap-4 [&>p]:shrink-0' : mode === 'batch' ? 'space-y-3' : 'space-y-6'} font-['Noto_Sans_TC'] text-[14px]`}>
      {!member && !preview && <div className="flex rounded-lg bg-black-100" role="tablist" aria-label="新增方式">
        {[['single', '個別新增'], ['batch', '批量匯入']].map(([key, label]) => <button type="button" key={key} role="tab" aria-selected={mode === key} disabled={busy} onClick={() => setMode(key as 'single' | 'batch')} className={`flex-1 rounded-lg px-4 py-2 ${mode === key ? 'bg-primary-900 text-white' : 'text-black-700'}`}>{label}</button>)}
      </div>}
      {mode === 'single' ? <>
        <label className="block space-y-2 font-semibold">姓名<input aria-label="姓名" className={MEMBER_INPUT} maxLength={255} value={person.name} disabled={busy} placeholder="成員姓名" onChange={(event) => setPerson({ ...person, name: event.target.value })} /></label>
        <label className="block space-y-2 font-semibold">信箱<input aria-label="信箱" className={MEMBER_INPUT} type="email" value={person.email} disabled={busy || !!member} placeholder="example@gmail.com" onChange={(event) => setPerson({ ...person, email: event.target.value })} /></label>
        <RolePairEditor families={families} value={person.assignments} disabled={busy} onChange={(assignments) => setPerson({ ...person, assignments })} />
        {!member && <p className="text-[12px] leading-5 text-black-500">授權信會寄到此信箱。成員登入並確認欲綁定的系統帳號後，才會啟用本期角色。</p>}
      </> : !preview ? <>
        <input ref={inputRef} type="file" accept=".xlsx" className="sr-only" aria-label="上傳通訊錄" disabled={busy} onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
        <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!busy) chooseFile(event.dataTransfer.files[0] ?? null); }} className="flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-primary-300 bg-primary-100 px-6 py-3 text-primary-900 focus-visible:outline-2 focus-visible:outline-primary-900">
          {file ? <FileText size={28} aria-hidden /> : <UploadCloud size={28} aria-hidden />}<span className="break-all">{file ? file.name : '點擊新增／拖曳通訊錄到此區塊'}</span><span className="text-[12px]">僅限 .xlsx，最大 10 MB</span>
        </button>
        <fieldset className="space-y-2"><legend className="mb-2 font-semibold">匯入時的預設角色</legend>{([['parent', '家長'], ['writer', '舊生／新生'], ['reviewer', '老骨頭'], ['assistant', '老師助理']] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-4"><span>{label}</span><select aria-label={`${label}的預設角色`} className={`${MEMBER_INPUT} max-w-40`} value={rules[key]} disabled={busy} onChange={(event) => setRules({ ...rules, [key]: event.target.value })}>{ROLE_OPTIONS.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>)}</fieldset>
        <p className="text-[12px] leading-5 text-black-500">依新武、初來、霧鹿、利稻、加拿五個分頁辨識家別。</p>
      </> : <>
        {preview.missing_sheets.length > 0 && <p className="rounded-lg bg-primary-100 p-3">未找到分頁：{preview.missing_sheets.join('、')}。</p>}
        <div className="shrink-0 space-y-1">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] leading-6"><span>共 <strong className="font-semibold">{rows.length}</strong> 筆名單</span><span className="text-primary-900">已選 <strong className="font-semibold">{selected.length}</strong> 筆</span><span className="text-[13px] text-black-500">未選取的 {rows.length - selected.length} 筆不會匯入</span></p>
          <p className="text-[13px] leading-5 text-black-700">可直接編輯姓名、信箱與角色；相同信箱的跨家角色會合併寄送一封授權信。</p>
        </div>
        {rows.some(row => row.duty.replace(/\s/g, '').includes('老師助理')) &&
          <p className="text-[13px] text-black-700">老師助理若免驗收，請按「免驗收」。其他角色會保留，沒有其他角色的該筆名單會略過，不寄授權信。</p>}
        <RosterPreviewTable rows={rows} onChange={setRows} disabled={busy} families={preview.families} />
        {!selectedValid && <p className="rounded-md bg-status-alert-bg px-3 py-2 text-[13px] leading-5 text-status-alert">請確認已選名單都有姓名、有效信箱與至少一個角色。其他團內職務需自行指定角色後勾選。</p>}
      </>}
      {(parseError || error) && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-[13px] text-status-alert">{parseError || error}</p>}
    </div>
  </Dialog>;
}
