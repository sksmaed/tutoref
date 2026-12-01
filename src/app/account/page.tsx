'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Settings } from 'lucide-react';
import { Toast } from '@/components/ui/toast';
import { PageHead } from '@/components/layout/PageHead';
import { useAuth } from '@/features/auth/useAuth';
import { useTermContext } from '@/features/review-shared/useTermContext';
import { ProfileCard } from '@/features/account/AccountCards';
import { TermManagement } from '@/features/account/TermManagement';
import { useProfileEdit } from '@/features/account/useProfileEdit';
import { BTN, BTN_PRIMARY, BTN_SM } from '@/lib/button-styles';

/** 所有登入帳號可編輯基本資訊；期別管理只開放本期教案組長。 */
export default function AccountPage() {
  const router = useRouter();
  const { loading, authenticated, user } = useAuth();
  const { can, reload } = useTermContext();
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
      <TermManagement enabled={can('organization.manage')} reloadContext={reload} />
      <Toast open={saved} type="success" title="設定已儲存" onClose={() => setSaved(false)} />
    </div>
  );
}
