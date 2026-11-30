'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTermManagement, startTerm, type TermSummary } from '@/services/organization';

export const TERM_CONFIRMATION = '新的一期我來啦！';

export function useTermManagement(enabled: boolean, reloadContext: () => Promise<void>) {
  const [terms, setTerms] = useState<TermSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState('');
  const [period, setPeriod] = useState<'冬' | '夏'>('冬');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [created, setCreated] = useState<TermSummary | null>(null);
  const inFlight = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) return;
    const request = ++generation.current;
    setLoading(true);
    setLoadError('');
    try {
      const rows = await fetchTermManagement();
      if (generation.current === request) setTerms(rows);
    } catch {
      if (generation.current === request) setLoadError('無法載入期別，請稍後重試。');
    } finally {
      if (generation.current === request) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void load();
    return () => { generation.current += 1; };
  }, [load]);

  const begin = () => {
    setYear('');
    setPeriod('冬');
    setConfirmation('');
    setSubmitError('');
    setOpen(true);
  };

  const valid = /^[0-9]{2}$/.test(year) && confirmation === TERM_CONFIRMATION;
  const submit = async () => {
    if (!enabled || !valid || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const result = await startTerm({ academic_year: year, semester_period: period, confirmation });
      setOpen(false);
      setCreated(result);
      setTerms((rows) => [result, ...rows.filter((row) => row.id !== result.id).map((row) => row.is_active ? { ...row, is_active: false, is_readonly: true } : row)]);
      // 開期成功後才刷新全站角色；刷新失敗不把已完成的開期當成失敗而重送。
      await reloadContext();
      await load();
    } catch (error) {
      const code = (error as { code?: string }).code;
      setSubmitError(code === 'organization:term_exists' ? '此期別已存在，請選擇其他年份或季別。' :
        (error as { status?: number }).status === 403 ? '目前沒有教案組長權限，請重新整理頁面確認。' : '建立失敗，請稍後再試；已保留你的填寫內容。');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  return { terms, loading, loadError, load, open, begin, close: () => { if (!inFlight.current) setOpen(false); },
    year, setYear, period, setPeriod, confirmation, setConfirmation, submitting, submitError, valid, submit,
    created, dismissSuccess: () => setCreated(null) };
}
