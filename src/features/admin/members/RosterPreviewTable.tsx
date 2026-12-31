'use client';
import { useEffect, useRef, useState } from 'react';
import { twMerge } from 'tailwind-merge';
import type { PreviewRow } from '@/services/members';
import { TABLE, TABLE_WRAP, TD, TH } from '@/lib/table-styles';
import { MEMBER_INPUT, ROLE_OPTIONS } from './RolePairEditor';

export type SelectedPreview = PreviewRow & { selected: boolean };
const CELL = twMerge(TD, 'border-black-200 border-r last:border-r-0 px-3 py-1.5 text-[15px] leading-6');
const HEADER = twMerge(TH, 'sticky top-0 z-10 border-black-200 border-r last:border-r-0 px-3 py-2.5 text-[14px] font-semibold leading-6');
const INPUT = twMerge(MEMBER_INPUT, 'rounded-md px-2 py-1.5 text-[15px] leading-6 focus-visible:ring-1 focus-visible:ring-primary-900');
const CHECKBOX = 'h-4 w-4 shrink-0 rounded accent-primary-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-900 disabled:opacity-50';

export function RosterPreviewTable({ rows, onChange, families, disabled }: { rows: SelectedPreview[]; onChange: (rows: SelectedPreview[]) => void; families: string[]; disabled: boolean }) {
  const [family, setFamily] = useState('');
  const selectAllRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const visible = rows.filter((row) => !family || row.family === family);
  const selectedCount = visible.filter((row) => row.selected).length;
  const selectableCount = visible.filter(row => row.roles.length).length;
  const allSelected = selectableCount > 0 && selectedCount === selectableCount;
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = selectedCount > 0 && !allSelected;
  }, [selectedCount, allSelected]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [family]);
  function update(key: string, change: Partial<SelectedPreview>) { onChange(rows.map((row) => row.key === key ? { ...row, ...change } : row)); }
  function setRoles(row: SelectedPreview, roles: string[]) {
    update(row.key, { roles, selected: roles.length > 0 && (row.selected || !row.roles.length) });
  }
  function selectVisible(selected: boolean) {
    const keys = new Set(visible.map((row) => row.key));
    onChange(rows.map((row) => keys.has(row.key) && row.roles.length ? { ...row, selected } : row));
  }
  return <section className="flex min-h-0 flex-1 flex-col" aria-label="預覽名單與角色">
    <div className="mb-3 flex shrink-0 border-b border-black-200" role="tablist" aria-label="預覽家別">
      {['', ...families].map((name) => <button type="button" key={name} role="tab" aria-selected={family === name} onClick={() => setFamily(name)} className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-900 ${family === name ? 'border-primary-900 text-primary-900' : 'border-transparent text-black-700 hover:bg-black-100/50'}`}>
        {name || '全團'}<span className={`rounded px-1.5 text-[12px] leading-5 ${family === name ? 'bg-primary-100' : 'bg-black-100 text-black-500'}`}>{rows.filter((row) => !name || row.family === name).length}</span>
      </button>)}
    </div>
    <div ref={scrollRef} className={twMerge(TABLE_WRAP, 'min-h-0 max-h-[54dvh] flex-1 overflow-auto rounded-lg')} tabIndex={0} role="region" aria-label="通訊錄預覽表格捲動區">
      <table className={twMerge(TABLE, 'min-w-[880px] table-fixed border-separate border-spacing-0 text-[15px] leading-6')}>
        <caption className="sr-only">五家通訊錄匯入預覽</caption>
        <colgroup><col className="w-[6%]" /><col className="w-[7%]" /><col className="w-[17%]" /><col className="w-[29%]" /><col className="w-[12%]" /><col className="w-[29%]" /></colgroup>
        <thead><tr>
          <th scope="col" className={twMerge(HEADER, 'px-2 text-center')}><label className="inline-flex cursor-pointer flex-col items-center gap-1 text-[12px] leading-4"><input ref={selectAllRef} type="checkbox" aria-label={`選取${family || '全團'}全部名單`} checked={allSelected} disabled={disabled || !selectableCount} onChange={(event) => selectVisible(event.target.checked)} className={CHECKBOX} />匯入</label></th>
          {['家別', '姓名', '信箱', '團內職務', '預設角色（可複選）'].map((label) => <th key={label} scope="col" className={HEADER}>{label}</th>)}
        </tr></thead>
        <tbody>{visible.length ? visible.map((row) => <tr key={row.key} className={`transition-colors last:[&>td]:border-b-0 ${row.selected ? 'hover:bg-primary-100/30' : 'bg-black-100/40 hover:bg-black-100/70'}`}>
          <td className={twMerge(CELL, 'px-2 text-center')}><input type="checkbox" aria-label={`匯入 ${row.name || row.key}`} checked={row.selected} disabled={disabled || !row.roles.length} onChange={(event) => update(row.key, { selected: event.target.checked })} className={CHECKBOX} /></td>
          <td className={`${CELL} whitespace-nowrap font-medium`}>{row.roles.includes('leader') ? row.roles.length>1 ? row.family+'、團本' : '團本' : row.family}</td>
          <td className={CELL}><input aria-label={`${row.key}姓名`} title={row.name} className={INPUT} value={row.name} disabled={disabled} onChange={(event) => update(row.key, { name: event.target.value })} /></td>
          <td className={CELL}><input type="email" aria-label={`${row.key}信箱`} title={row.email} className={INPUT} value={row.email} disabled={disabled} onChange={(event) => update(row.key, { email: event.target.value })} /></td>
          <td className={`${CELL} break-words`}>{row.duty || <span className="text-black-500">未填寫</span>}</td>
          <td className={CELL}><div className="grid grid-cols-2 gap-x-2">{ROLE_OPTIONS.map((role) => <label key={role.value} className="inline-flex min-h-6 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[14px] leading-6"><input type="checkbox" aria-label={`${row.key}角色：${role.label}`} className={CHECKBOX} checked={row.roles.includes(role.value)} disabled={disabled} onChange={(event) => setRoles(row, event.target.checked ? [...row.roles, role.value] : row.roles.filter((value) => value !== role.value))} />{role.value==='leader'?'團本・教案組長':role.label}</label>)}</div>
            {row.duty.replace(/\s/g, '').includes('老師助理') && row.roles.includes('reviewer') &&
              <button type="button" disabled={disabled} className="text-[13px] text-primary-900 underline" onClick={() => setRoles(row, row.roles.filter(value => value !== 'reviewer'))}>免驗收</button>}
            {!row.roles.length && <span className="text-[12px] leading-5 text-black-500">未指派角色，略過此筆</span>}</td>
        </tr>) : <tr><td colSpan={6} className={twMerge(CELL, 'border-0 py-10 text-center text-black-500')}>此家別沒有可預覽的名單。</td></tr>}</tbody>
      </table>
    </div>
  </section>;
}
