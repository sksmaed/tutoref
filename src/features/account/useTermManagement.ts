'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchTermManagement, startTerm, type TermSummary } from '@/services/organization';
import type { TermRow } from '@/services/review';

export const TERM_CONFIRMATION = '新的一期我來啦！';

export function useTermManagement(enabled: boolean, reloadContext: () => Promise<void>) {
  const [current, setCurrent] = useState<TermSummary>();
  const [created, setCreated] = useState<TermRow>();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const inFlight = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) return;
    const request = ++generation.current;
    setLoading(true);
    setLoadError('');
    try {
      const [term] = await fetchTermManagement();
      if (generation.current !== request) return;
      setCurrent(term);
      return term;
    } catch {
      if (generation.current === request) setLoadError('無法取得下一期，請重新整理或聯絡後台工程師。');
    } finally {
      if (generation.current === request) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void load();
    return () => { generation.current += 1; };
  }, [load]);

  async function begin() {
    setConfirmation('');
    setSubmitError('');
    const preview = await load();
    if (preview && preview.id === current?.id && !preview.is_readonly) setOpen(true);
    else if (preview) {
      setLoadError('目前已切換期別，請重新確認。');
      await reloadContext();
    }
  }

  const valid = !!current && !current.exists && !current.is_readonly && confirmation === TERM_CONFIRMATION;
  async function submit() {
    if (!enabled || !current || !valid || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const result = await startTerm({ source_id: current.id, confirmation });
      setOpen(false);
      setCreated(result);
      setCurrent(undefined);
      await Promise.allSettled([reloadContext(), load()]);
    } catch (error) {
      const code = (error as { code?: string }).code;
      setSubmitError(code === 'organization:term_exists' ? '下一期已存在，請聯絡後台工程師。' :
        code === 'organization:term_changed' ? '目前已切換期別，請重新整理。' :
        '無法建立新期，請先確認目前期別與管理權限。');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }
  return { current, loading, loadError, load, open, begin, close: () => { if (!inFlight.current) setOpen(false); },
    confirmation, setConfirmation, submitting, submitError, valid, submit, created };
}
