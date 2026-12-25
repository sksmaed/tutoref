'use client';

import { FileText } from 'lucide-react';
import { TABLE, TABLE_WRAP, TD, TH } from '@/lib/table-styles';
import { goodTint, type Row } from './types';

interface ResultsTableProps {
  searching: boolean;
  pageRows: Row[];
  detailLoading: boolean;
  detailPlanId: string | null;
  favoritePendingId: string | null;
  onView: (row: Row) => void;
  onToggleLike: (id: string) => void;
}

const COLUMNS = [
  { label: '家別', width: '9%' },
  { label: '期數', width: '10%' },
  { label: '類別', width: '10%' },
  { label: '教案名稱', width: '35%' },
  { label: '撰寫者', width: '16%' },
  { label: '查看', width: '10%' },
  { label: '收藏', width: '10%' },
];
const CELL = `${TD} border-r border-black-200 last:border-r-0`;

/** 桌面檢索結果。既有標籤只取自 API，不補造尚未產生的資料。 */
export default function ResultsTable({ searching, pageRows, detailLoading, detailPlanId, favoritePendingId, onView, onToggleLike }: ResultsTableProps) {
  return (
    <div className={`mt-5 hidden md:block ${TABLE_WRAP}`} aria-busy={searching}>
      <table className={`${TABLE} table-fixed`}>
        <caption className="sr-only">教案檢索結果</caption>
        <colgroup>{COLUMNS.map((column) => <col key={column.label} style={{ width: column.width }} />)}</colgroup>
        <thead><tr>{COLUMNS.map((column) => (
          <th key={column.label} scope="col" style={{ textAlign: 'center' }} className={`${TH} border-r border-black-200 last:border-r-0`}>{column.label}</th>
        ))}</tr></thead>
        <tbody>
          {searching ? Array.from({ length: 5 }, (_, index) => (
            <tr key={index}>{COLUMNS.map((column) => <td key={column.label} className={CELL}><div className="h-4 animate-pulse rounded bg-black-100" /></td>)}</tr>
          )) : !pageRows.length ? (
            <tr><td colSpan={COLUMNS.length} className="py-12 text-center text-[15px] text-black-500">查無符合條件的教案，請調整檢索條件後再試。</td></tr>
          ) : pageRows.map((row) => {
            const opening = detailLoading && detailPlanId === row.id;
            return (
              <tr key={row.id} onClick={() => !opening && onView(row)} className={`transition-colors hover:bg-primary-100/40 last:[&>td]:border-b-0 ${opening ? 'cursor-wait opacity-60' : 'cursor-pointer'}`}>
                <td className={`${CELL} text-center`}>{row.family || '—'}</td>
                <td className={`${CELL} whitespace-nowrap text-center`}>{row.issue.replace(/(冬|夏)$/, ' $1') || '—'}</td>
                <td className={`${CELL} text-center`}>{row.category || '—'}</td>
                <td className={`${CELL} break-words`}>
                  <div className="flex items-start gap-2">
                    <span className="font-medium leading-6" title={row.title}>{row.title}</span>
                    {row.good && <span className="inline-flex shrink-0 items-center rounded-full bg-status-done-bg p-1" title="優良教案"><img src="/icons/good.svg" alt="優良教案" width={14} height={14} style={goodTint} /></span>}
                  </div>
                  {!!row.hashtags?.length && <div className="mt-1 flex flex-wrap gap-x-2 text-[12px] leading-5 text-black-500" aria-label="教案標籤">
                    {row.hashtags.map((tag) => <span key={tag}># {tag}</span>)}
                  </div>}
                </td>
                <td className={`${CELL} break-words text-center`}>{row.author || '—'}</td>
                <td className={`${CELL} text-center`}>
                  <button type="button" aria-label={`查看「${row.title}」`} disabled={opening}
                    onClick={(event) => { event.stopPropagation(); onView(row); }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg outline-none enabled:cursor-pointer hover:bg-primary-100 focus-visible:ring-2 focus-visible:ring-primary-900 disabled:cursor-wait">
                    <FileText size={21} strokeWidth={1.8} aria-hidden />
                  </button>
                </td>
                <td className={`${CELL} text-center`}>
                  <button type="button" aria-label={row.liked ? '取消收藏' : '加入收藏'} aria-pressed={!!row.liked} disabled={favoritePendingId === row.id}
                    onClick={(event) => { event.stopPropagation(); onToggleLike(row.id); }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg outline-none enabled:cursor-pointer hover:bg-primary-100 focus-visible:ring-2 focus-visible:ring-primary-900 disabled:cursor-wait disabled:opacity-60">
                    <img src={row.liked ? '/icons/liked.svg' : '/icons/like.svg'} alt="" width={22} height={22} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
