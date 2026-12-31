'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import type { Round, TermContext } from './types';

export function useReviewPeriod(context: TermContext | null, stage: Round) {
  const [now, setNow] = useState(() => Date.now());
  const schedule = context?.stage_state;
  const times = [schedule?.initial.submission_due_at, schedule?.initial.review_due_at,
    schedule?.final.submission_due_at, schedule?.final.review_due_at].map(value => Date.parse(value ?? ''));
  const complete = times.every((value, i) => Number.isFinite(value) && (!i || value > times[i - 1]));
  const due = times[stage === 'initial' ? 0 : 2];
  useEffect(() => {
    if (!Number.isFinite(due) || now >= due) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(86400000, Math.max(0, due - Date.now())));
    return () => window.clearTimeout(timer);
  }, [due, now]);
  return { complete, closed: complete && now >= due };
}

export function useReviewNumber() {
  const params = useSearchParams();
  const value = Number(params?.get('cycle'));
  return Number.isSafeInteger(value) && value > 1 ? value : 1;
}

export function CycleTabs({ numbers }: { numbers: number[] }) {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const selected = useReviewNumber();
  const options = Array.from(new Set([1, ...numbers])).sort((a, b) => a - b);
  if (options.length === 1 && selected === 1) return null;
  return <nav aria-label="初驗輪次" className="flex flex-wrap gap-2">
    {options.map(n => <button key={n} type="button" aria-current={n === selected ? 'page' : undefined}
      className={n === selected ? BTN_PRIMARY : BTN} onClick={() => {
        const next = new URLSearchParams(params?.toString());
        if (n === 1) next.delete('cycle');
        else next.set('cycle', String(n));
        router.replace(path + '?' + next.toString());
      }}>{n === 1 ? '首次初驗' : '第 ' + n + ' 輪補驗'}</button>)}
  </nav>;
}
