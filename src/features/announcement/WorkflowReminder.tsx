'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { fetchAnnouncements, type AnnouncementRow } from '@/services/review';
import { markAnnouncementRead } from '@/services/workflow';

export function AnnouncementActions({ announcement }: { announcement: AnnouncementRow }) {
  const { can } = useTermContext();
  const round = announcement.stage === 'final' ? 'final' : 'initial';
  const actions = announcement.actions ?? [];
  return <div className="mt-3 flex flex-wrap gap-4 text-[15px] text-primary-900">
    {actions.includes('review') && can('review.submit') && <Link href={`/review/tasks?round=${round}`}>前往驗收任務 →</Link>}
    {(actions.includes('result') || actions.includes('revision')) && can('plan.current_author') && <Link href={`/review/tasks?round=${round}`}>查看結果與回饋 →</Link>}
    {(actions.includes('submit') || actions.includes('result')) && can('family.submit') && <Link href={`/review/family?round=${round}`}>前往家內教案 →</Link>}
  </div>;
}

export function WorkflowReminder() {
  const { context } = useTermContext(); const termId = context?.current_term?.id;
  const [rows, setRows] = useState<AnnouncementRow[]>([]); const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const load = async () => { try { const data = await fetchAnnouncements({ termId }); if (active) setRows(data.filter(row => !row.is_read && !row.dismissed)); } catch { /* 公告頁提供重試。 */ } };
    void load(); const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [termId]);
  const row = rows[0]; if (!row) return null;
  return <aside className="mb-5 rounded-xl border border-primary-300 bg-primary-100 p-4 text-[15px]">
    <div className="flex items-start justify-between gap-4"><Link className="font-bold" href={`/announcement/${row.id}`}>團內通知：{row.title}{rows.length > 1 ? `（另有 ${rows.length - 1} 則）` : ''}</Link><button className="shrink-0 text-black-500" aria-label="關閉這則提醒" onClick={async () => { try { await markAnnouncementRead(row.id, true); setRows((await fetchAnnouncements({ termId })).filter(item => !item.is_read && !item.dismissed)); } catch { setError('無法關閉提醒，請稍後再試。'); } }}>✕</button></div>
    <AnnouncementActions announcement={row} />{error && <p role="alert" className="text-status-alert">{error}</p>}
  </aside>;
}
