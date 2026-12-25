'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

const openStack: symbol[] = [];

const SIZE_CLASS = {
  sm: 'max-w-[500px]',
  md: 'max-w-[760px]',
  lg: 'max-w-[1040px]',
} as const;

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** 標題上方的小字，例如「26 夏・初驗・新武」。 */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  /** 標題下方的說明。 */
  subtitle?: React.ReactNode;
  size?: keyof typeof SIZE_CLASS;
  /** 設定頁的小型置中彈窗。預設外觀維持現有對話框。 */
  variant?: 'default' | 'compact';
  /** 底部按鈕列（靠右）。 */
  footer?: React.ReactNode;
  /** 進行中時不允許關閉（例如送出中）。 */
  busy?: boolean;
  /** 內容區佈局；例如預覽表格需自行管理內部捲動。 */
  bodyClassName?: string;
  children: React.ReactNode;
}

/** v13 `.modal`：標題列與按鈕列固定，內容區捲動。點遮罩或按 Esc 關閉。 */
export function Dialog({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  size = 'md',
  variant = 'default',
  footer,
  busy = false,
  bodyClassName = '',
  children,
}: DialogProps) {
  // 疊兩層 Dialog 時（例如上傳視窗開在教案視窗上），Esc 只關最上層
  // onClose / busy 放 ref：父層每次 render 都給新的 onClose，不能因此重排堆疊順序
  const [id] = useState(() => Symbol('dialog'));
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, busy });
  latest.current = { onClose, busy };
  useEffect(() => {
    if (!open) return;
    openStack.push(id);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || latest.current.busy) return;
      if (openStack[openStack.length - 1] === id) latest.current.onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const index = openStack.lastIndexOf(id);
      if (index >= 0) openStack.splice(index, 1);
    };
  }, [open, id]);

  useEffect(() => {
    if (!open || variant !== 'compact') return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const initial = panel?.querySelector<HTMLElement>('select, input:not(:disabled)') ?? panel?.querySelector<HTMLElement>('button');
    initial?.focus();
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || openStack[openStack.length - 1] !== id) return;
      const controls = Array.from(panel?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]') ?? []);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onTab);
    return () => {
      document.removeEventListener('keydown', onTab);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open, variant, id]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black-900/40 p-4 sm:p-[30px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[88dvh] w-full flex-col overflow-hidden bg-white shadow-[0_24px_90px_rgba(0,0,0,0.25)] ${variant === 'compact' ? 'max-w-[400px] rounded-lg' : `rounded-[18px] ${SIZE_CLASS[size]}`}`}
      >
        <div className={variant === 'compact' ? 'px-6 pb-0 pt-7 text-center' : 'flex items-center justify-between gap-3 border-b border-black-200 px-5 py-[18px]'}>
          <div className="min-w-0 font-['Noto_Sans_TC']">
            {eyebrow && <p className="text-[12px] text-black-500">{eyebrow}</p>}
            <h2 id={titleId} className={`${variant === 'compact' ? 'text-[16px]' : 'text-[17px]'} font-bold leading-[150%] text-black-900`}>{title}</h2>
            {subtitle && <p className="mt-[2px] text-[12px] text-black-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="關閉"
            className={`${variant === 'compact' ? 'absolute right-3 top-3' : 'shrink-0'} cursor-pointer px-[6px] py-[3px] text-[22px] leading-none text-black-500 hover:text-black-900 disabled:cursor-not-allowed`}
          >
            ×
          </button>
        </div>
        <div className={`min-h-0 flex-1 ${bodyClassName || 'overflow-y-auto'} ${variant === 'compact' ? 'px-6 pb-0 pt-6' : 'p-5'}`}>{children}</div>
        {footer && (
          <div className={variant === 'compact' ? 'px-6 pb-8 pt-8' : 'flex flex-wrap items-center justify-end gap-2 border-t border-black-200 px-5 py-[14px]'}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** 標籤／值兩欄（v13 `.kv`）。 */
export function KeyValueList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-[18px] gap-y-[10px] font-['Noto_Sans_TC'] text-[14px] sm:grid-cols-[150px_1fr]">
      {items.map((item) => (
        <React.Fragment key={item.label}>
          <dt className="text-black-500">{item.label}</dt>
          <dd className="font-medium text-black-900">{item.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
