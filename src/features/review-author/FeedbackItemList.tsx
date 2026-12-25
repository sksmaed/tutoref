'use client';

import React, { useEffect, useState } from 'react';
import { BTN_PRIMARY, BTN_SM } from '@/lib/button-styles';
import { StatusChip } from '@/features/review-shared/StatusChip';
import type { FeedbackItemRow, FeedbackStatus } from '@/services/review';

const STATUS_LABEL: Record<string, string> = {
  todo: '待處理',
  changed: '已修改',
  partially_changed: '部分修改',
  not_changed: '不修改',
};

/** 上游 §12.3：只有「部分修改」與「不修改」要說明理由。 */
export function requiresReason(status: FeedbackStatus): boolean {
  return status === 'partially_changed' || status === 'not_changed';
}

const ACTIONS: { value: FeedbackStatus; label: string }[] = [
  { value: 'changed', label: '已修改' },
  { value: 'partially_changed', label: '部分修改' },
  { value: 'not_changed', label: '不修改' },
];

interface FeedbackItemListProps {
  items: FeedbackItemRow[];
  working: boolean;
  readonly?: boolean;
  onRespond: (itemId: string, status: FeedbackStatus, body: string) => Promise<void>;
}

const FeedbackRow: React.FC<{
  item: FeedbackItemRow;
  working: boolean;
  onRespond: FeedbackItemListProps['onRespond'];
  readonly?: boolean;
}> = ({ item, working, onRespond, readonly = false }) => {
  /** 需要理由的狀態會先展開輸入框；不需要理由的直接送出。 */
  const [pending, setPending] = useState<FeedbackStatus | null>(null);
  const [body, setBody] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // 就地更新後把暫存狀態收掉
  useEffect(() => {
    setPending(null);
    setBody('');
  }, [item.status, item.responses.length]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 2500);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const submit = async (status: FeedbackStatus, reason: string) => {
    setError('');
    try { await onRespond(item.id, status, reason); setSaved(true); }
    catch (err) { setError(err instanceof Error ? err.message : '更新失敗，請重試'); }
  };

  const handleAction = (status: FeedbackStatus) => {
    if (requiresReason(status)) {
      setPending(status);
      return;
    }
    void submit(status, '');
  };

  return (
    <li className="rounded-xl border border-black-200 bg-white p-[14px]">
      {(item.criterion || item.reviewer_label) && <p className="mb-2 text-[13px] font-medium text-black-700">{[item.criterion, item.reviewer_label].filter(Boolean).join('・')}</p>}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 font-['Noto_Sans_TC'] text-[14px] text-black-900">{item.body}</p>
        <span className="flex items-center gap-2">
          {saved && <span className="font-['Noto_Sans_TC'] text-[12px] text-status-done">已儲存</span>}
          {!item.is_reference && <StatusChip status={STATUS_LABEL[item.status] ?? item.status} />}
        </span>
      </div>

      {item.responses.map((response, index) => (
        <p key={index} className="mt-[10px] rounded-[9px] bg-black-100 px-3 py-[10px] font-['Noto_Sans_TC'] text-[13px] text-black-700">
          <span className="font-bold">處理說明：</span>{response.body}
        </p>
      ))}

      {readonly || item.is_reference ? null : pending === null ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed border-black-200 pt-3">
          {ACTIONS.map((action) => (
            <button
              key={action.value}
              type="button"
              disabled={working}
              onClick={() => handleAction(action.value)}
              className={`rounded-lg px-3 py-1 font-['Noto_Sans_TC'] text-[13px] hover:cursor-pointer disabled:cursor-not-allowed ${
                item.status === action.value
                  ? 'bg-primary-900 text-white'
                  : 'bg-black-100 text-black-700 hover:bg-primary-100'
              }`}
            >
              {action.label}
            </button>
          ))}
          {item.status !== 'todo' && (
            <span className="self-center font-['Noto_Sans_TC'] text-[12px] text-black-500">
              改主意的話再點一次就好
            </span>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-start gap-2 border-t border-dashed border-black-200 pt-3">
          <input
            type="text"
            autoFocus
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={
              pending === 'partially_changed'
                ? '已修改哪些、哪些仍未修改（必填）'
                : '為什麼不修改（必填）'
            }
            className="min-w-[220px] flex-1 rounded-[10px] border border-black-200 px-3 py-[6px] font-['Noto_Sans_TC'] text-[14px]"
          />
          <button
            type="button"
            onClick={() => void submit(pending, body)}
            disabled={working || !body.trim()}
            className={`${BTN_PRIMARY} ${BTN_SM}`}
          >
            送出「{STATUS_LABEL[pending]}」
          </button>
          <button
            type="button"
            onClick={() => {
              setPending(null);
              setBody('');
            }}
            className="self-center font-['Noto_Sans_TC'] text-[13px] text-black-500 hover:cursor-pointer"
          >
            取消
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-[13px] text-status-alert">{error}</p>}
    </li>
  );
};

export const FeedbackItemList: React.FC<FeedbackItemListProps> = ({ items, working, onRespond, readonly = false }) => {
  if (items.length === 0) {
    return (
      <p className="font-['Noto_Sans_TC'] text-[14px] text-black-500">
        這份教案還沒有回饋。結果發布之後回饋會出現在這裡。
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <FeedbackRow key={item.id} item={item} working={working} onRespond={onRespond} readonly={readonly} />
      ))}
    </ul>
  );
};
