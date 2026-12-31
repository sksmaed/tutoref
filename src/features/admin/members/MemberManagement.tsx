'use client';
import { useMemo, useState } from 'react';
import { Search, UploadCloud, Users, X } from 'lucide-react';
import { PageHead } from '@/components/layout/PageHead';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { BTN_PRIMARY, BTN_SM } from '@/lib/button-styles';
import type { RosterMember } from '@/services/members';
import { useMemberManagement } from './useMemberManagement';
import { MemberInviteDialog } from './MemberInviteDialog';
import { RosterMembersTable } from './RosterMembersTable';

export default function MemberManagement() {
  const { context, can, reload: reloadContext, loading: contextLoading } = useTermContext();
  const termId = context?.current_term?.id ?? null;
  const allowed = can('organization.manage');
  const data = useMemberManagement(termId, allowed, reloadContext);
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('');
  const [editing, setEditing] = useState<RosterMember | 'new' | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const visible = useMemo(() => data.rows.filter((row) => (!family || row.roles.some((role) => family === 'group' ? role.role === 'leader' : role.family_id === family)) && `${row.name} ${row.email}`.toLowerCase().includes(query.trim().toLowerCase())), [data.rows, family, query]);
  const totalPages = Math.max(1, Math.ceil(visible.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageRows = visible.slice((currentPage - 1) * 10, currentPage * 10);
  if (contextLoading) return <p role="status">正在載入…</p>;
  if (!allowed) return <p role="alert" className="py-8 text-black-700">只有管理帳號或本期教案組長可以管理成員。</p>;
  return <div className="font-['Noto_Sans_TC']">
    <PageHead title="成員管理" icon={<Users size={25} strokeWidth={1.8} aria-hidden />} actions={<button type="button" className={`${BTN_PRIMARY} ${BTN_SM}`} disabled={data.working || !termId} onClick={() => { data.clearError(); setEditing('new'); }}><UploadCloud size={16} aria-hidden />新增成員</button>} />
    <div className="mb-6 mt-6 flex border-b border-black-200" role="tablist" aria-label="成員家別">{[{ id: '', name: '全部' }, { id:'group', name:'團本' }, ...data.families].map((item) => <button key={item.id} type="button" role="tab" aria-selected={family === item.id} onClick={() => { setFamily(item.id); setPage(1); setMenu(null); }} className={`flex-1 border-b-2 px-2 py-2.5 text-[15px] font-medium ${family === item.id ? 'border-primary-900 text-black-900' : 'border-transparent text-black-700'}`}>{item.name}</button>)}</div>
    <div className="mb-6 flex items-center gap-3 rounded-lg bg-white px-4 py-3 shadow-[2px_2px_10px_rgba(0,0,0,0.1)]"><Search size={19} className="text-black-300" aria-hidden /><input aria-label="搜尋成員姓名或信箱" placeholder="輸入成員姓名／信箱" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); setMenu(null); }} /><button type="button" aria-label="清除成員搜尋" disabled={!query} onClick={() => { setQuery(''); setPage(1); setMenu(null); }} className="text-black-300 enabled:hover:text-primary-900"><X size={17} /></button></div>
    {data.notice && <p role="status" className="mb-4 rounded-lg bg-secondary-100 p-3 text-[13px] text-secondary-700">{data.notice}</p>}
    {data.error && !editing && <div role="alert" className="mb-4 rounded-lg bg-status-alert-bg p-3 text-[13px] text-status-alert">{data.error}<button type="button" className="ml-3 underline" onClick={() => void data.reload()}>重新載入</button></div>}
    <RosterMembersTable rows={pageRows} loading={data.loading} working={data.working} menu={menu} onMenuChange={setMenu}
      onEdit={(member) => { setEditing(member); setMenu(null); data.clearError(); }} onResend={(member) => { setMenu(null); void data.resend(member); }} />
    {visible.length > 10 && <nav aria-label="成員分頁" className="mt-5 flex items-center justify-center gap-3 text-[14px]">
      <button type="button" disabled={currentPage === 1} onClick={() => { setPage(currentPage - 1); setMenu(null); }} className="rounded border border-black-200 bg-white px-3 py-2 disabled:opacity-40">上一頁</button>
      <span>第 {currentPage} 頁，共 {totalPages} 頁（{visible.length} 位成員）</span>
      <button type="button" disabled={currentPage === totalPages} onClick={() => { setPage(currentPage + 1); setMenu(null); }} className="rounded border border-black-200 bg-white px-3 py-2 disabled:opacity-40">下一頁</button>
    </nav>}
    <MemberInviteDialog open={editing !== null} member={editing === 'new' ? null : editing} families={data.families} working={data.working} error={data.error} onClose={() => { if (!data.working) setEditing(null); }} onSave={(people) => data.save(people, editing === 'new' ? null : editing)} />
  </div>;
}
