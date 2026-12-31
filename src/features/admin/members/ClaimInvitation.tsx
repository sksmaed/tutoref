'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/features/auth/useAuth';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { claimInvitation, invitationInfo } from '@/services/members';
import { ROLE_LABEL } from '@/components/layout/user-display';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { MEMBER_INPUT } from './RolePairEditor';

export default function ClaimInvitation() {
  const token = useSearchParams().get('token') || '';
  const auth = useAuth();
  const { reload } = useTermContext();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof invitationInfo>> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    if (!token) { setError('授權連結不完整，請重新開啟信件中的連結。'); setLoading(false); return; }
    void invitationInfo(token).then((result) => { if (active) setInfo(result); }).catch((err) => { if (active) setError(err instanceof Error ? err.message : '無法讀取授權連結。'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);
  const loginUrl = `/login?next=${encodeURIComponent(`/claim-invitation?token=${encodeURIComponent(token)}`)}`;
  async function claim() {
    setWorking(true); setError('');
    try { await claimInvitation(token, email); await reload(); setDone(true); }
    catch (err) { setError(err instanceof Error ? err.message : '綁定失敗，請重試。'); }
    finally { setWorking(false); }
  }
  return <div className="mx-auto mt-8 max-w-lg rounded-lg bg-white p-8 font-['Noto_Sans_TC'] shadow-[2px_2px_10px_rgba(0,0,0,0.1)]">
    <h1 className="mb-6 text-center text-[21px] font-bold">教案驗收授權認領</h1>
    {loading || auth.loading ? <p role="status">正在確認授權連結…</p> : done ? <div role="status" className="space-y-5 text-center"><p>綁定成功！本期角色已啟用。</p><Link href="/" className={BTN_PRIMARY}>開始使用 Tutoref</Link></div> : <div className="space-y-5">
      {info && <><p>{info.name}，您獲邀加入 {info.term_label}。</p><ul className="space-y-2 rounded-lg bg-primary-100 p-4">{info.roles.map((role) => <li key={`${role.family_id}:${role.role}`}>{role.role==='leader'?'團本':role.family_name || '待指定家別'}・{ROLE_LABEL[role.role] || role.role}</li>)}</ul>
        {!auth.authenticated ? <><p className="text-[14px] leading-6">請先登入或註冊欲綁定的系統帳號，再回到此頁確認。授權信箱可與系統帳號不同。</p><Link href={loginUrl} className={BTN_PRIMARY}>登入／註冊後綁定</Link></> : <>
          <p className="break-all text-[14px]">目前登入：{auth.user?.email}</p>
          <label className="block space-y-2 text-[14px] font-semibold">欲綁定的系統帳號<input type="email" className={MEMBER_INPUT} value={email} disabled={working} placeholder="請再次輸入目前登入的帳號信箱" onChange={(event) => setEmail(event.target.value)} /></label>
          <p className="text-[12px] leading-5 text-black-500">請確認是您自己的系統帳號。若要綁定另一個帳號，請先切換帳號後再開啟原授權連結。</p>
          <div className="flex flex-wrap gap-3"><button type="button" className={BTN_PRIMARY} disabled={working || !email.trim()} onClick={() => void claim()}>{working ? '綁定中…' : '確認綁定並啟用'}</button><button type="button" className={BTN} disabled={working} onClick={async () => { await auth.logout(); setEmail(''); }}>切換帳號</button></div>
        </>}
      </>}
      {error && <p role="alert" className="rounded-lg bg-status-alert-bg p-3 text-[14px] text-status-alert">{error}</p>}
    </div>}
  </div>;
}
