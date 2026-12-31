'use client';

import { twMerge } from 'tailwind-merge';
import { ROLE_LABEL } from '@/components/layout/user-display';
import { TABLE, TABLE_WRAP, TD, TH } from '@/lib/table-styles';
import type { RosterMember } from '@/services/members';
import { MemberActionsMenu } from './MemberActionsMenu';

interface Props {
  rows: RosterMember[];
  loading: boolean;
  working: boolean;
  menu: string | null;
  onMenuChange: (id: string | null) => void;
  onEdit: (member: RosterMember) => void;
  onResend: (member: RosterMember) => void;
}

// Separate borders avoid positioned-cell border painting issues. Every column uses the same grid.
const CELL = twMerge(TD, 'border-black-200 px-4 py-2 text-[15px] leading-6');
const GRID_CELL = `${CELL} border-r last:border-r-0`;
const HEADER = twMerge(TH, 'border-black-200 px-4 py-2.5 text-[14px] font-semibold leading-6');

export function RosterMembersTable({ rows, loading, working, menu, onMenuChange, onEdit, onResend }: Props) {
  return <div className={TABLE_WRAP}>
    <table className={twMerge(TABLE, 'table-fixed border-separate border-spacing-0 text-[15px] leading-6')}>
      <caption className="sr-only">本期成員名單</caption>
      <colgroup><col className="w-[16%]" /><col className="w-[27%]" /><col className="w-[33%]" /><col className="w-[18%]" /><col className="w-[6%]" /></colgroup>
      <thead><tr>{['姓名', '信箱', '本期角色', '帳號狀態', '操作'].map((title, index) => <th key={title} scope="col" style={{ textAlign: 'center' }} className={twMerge(HEADER, 'border-r last:border-r-0', index === 4 && 'px-2')}>
        {title === '操作' ? <span className="sr-only">操作</span> : title}
      </th>)}</tr></thead>
      <tbody>
        {loading || !rows.length ? <tr><td colSpan={5} className={twMerge(CELL, 'border-b-0 py-10 text-center text-black-500')}>{loading ? '正在載入成員…' : '尚無符合條件的成員。'}</td></tr> : rows.map((row) => <tr key={row.id} className="transition-colors hover:bg-primary-100/30 last:[&>td]:border-b-0">
          <td className={`${GRID_CELL} break-words text-center font-medium`}>{row.name}</td>
          <td className={`${GRID_CELL} text-center [overflow-wrap:anywhere]`}>{row.email}</td>
          <td className={GRID_CELL}><div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5">
            {row.roles.length ? row.roles.map((role) => <span key={`${role.family_id}:${role.role}`} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] leading-6">
              <span className="rounded border border-primary-900 px-2 text-[12px] leading-5 text-primary-900">{role.role==='leader'?'團本':role.family_name || '待指定家別'}</span>
              {ROLE_LABEL[role.role] || role.role}
            </span>) : <span className="text-black-500">—</span>}
          </div></td>
          <td className={GRID_CELL}><div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            <span>{row.status === 'active' ? '已啟用' : '未認領'}</span>
            {row.status === 'unclaimed' && <span className={`text-[12px] leading-[18px] ${row.delivery_status === 'failed' ? 'text-status-alert' : 'text-black-500'}`}>
              {row.delivery_status === 'sent' ? '授權信已寄出' : row.delivery_status === 'failed' ? '寄信失敗，可重寄' : '等待寄信'}
            </span>}
          </div></td>
          <td className={twMerge(GRID_CELL, 'px-2 text-center')}>
            <MemberActionsMenu member={row} open={menu === row.id} disabled={working}
              onOpenChange={(open) => onMenuChange(open ? row.id : null)} onEdit={() => onEdit(row)} onResend={() => onResend(row)} />
          </td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
