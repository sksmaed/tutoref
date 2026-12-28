'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Settings } from 'lucide-react';
import { Toast } from '@/components/ui/toast';
import { PageHead } from '@/components/layout/PageHead';
import { useAuth } from '@/features/auth/useAuth';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { ProfileCard } from '@/features/account/AccountCards';
import { PeriodSchedule } from '@/features/admin/review-manage/PeriodSchedule';
import { formatDateTime } from '@/features/review-shared/format';
import { TermManagement } from '@/features/account/TermManagement';
import { useProfileEdit } from '@/features/account/useProfileEdit';
import { BTN, BTN_PRIMARY, BTN_SM } from '@/lib/button-styles';

/** 所有登入帳號可編輯基本資訊；開期只開放管理帳號。 */
export default function AccountPage() {
  const router = useRouter();
  const { loading, authenticated, user } = useAuth();
  const { context, can, reload } = useTermContext();
  const profile = useProfileEdit();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!loading && !authenticated) router.replace('/login');
  }, [authenticated, loading, router]);

  if (loading || !authenticated) return null;

  return (
    <div className="pb-12 pt-3 md:pt-2">
      <PageHead title="設定" icon={<Settings size={25} strokeWidth={1.8} aria-hidden />} className="mb-9" />
      <section aria-labelledby="profile-title">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 id="profile-title" className="font-['Noto_Sans_TC'] text-[16px] font-bold text-black-700">基本資訊</h2>
          {profile.editing ? (
            <div className="flex gap-2">
              <button type="button" className={`${BTN} ${BTN_SM}`} onClick={profile.cancel} disabled={profile.saving}>取消</button>
              <button type="button" className={`${BTN_PRIMARY} ${BTN_SM}`} disabled={profile.saving}
                onClick={async () => { if (await profile.save()) setSaved(true); }}>
                {profile.saving ? '儲存中…' : '儲存'}
              </button>
            </div>
          ) : (
            <button type="button" className={`${BTN_PRIMARY} ${BTN_SM} shadow-sm`} onClick={profile.start}>
              <Pencil size={16} strokeWidth={1.8} aria-hidden />編輯
            </button>
          )}
        </div>
        <ProfileCard user={user} editing={profile.editing} name={profile.name} onNameChange={profile.setName} error={profile.error} />
      </section>
      <TermManagement enabled={can('term.start')} reloadContext={reload} />
      {context?.current_term && <section className="mt-10 space-y-4">
        <h2 className="font-semibold text-black-700">本期時程・{context.current_term.label}</h2>
        {can('schedule.manage') ? <PeriodSchedule key={context.current_term.id} termId={context.current_term.id} reload={reload} /> :
          <div className="rounded-lg bg-white p-5">
            <p className="mb-3 text-sm text-black-700">由本期教案組長設定。</p>
            <dl className="grid gap-3 md:grid-cols-2">
              {(['initial','final'] as const).map(stage=><div key={stage} className="space-y-2">
                <dt className="font-semibold">{stage==='initial'?'初驗':'總驗'}</dt>
                <dd>送件截止　{formatDateTime(context.stage_state[stage].submission_due_at)}</dd>
                <dd>驗收截止　{formatDateTime(context.stage_state[stage].review_due_at)}</dd>
              </div>)}
            </dl>
          </div>}
      </section>}
      <Toast open={saved} type="success" title="設定已儲存" onClose={() => setSaved(false)} />
    </div>
  );
}
