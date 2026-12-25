import { Suspense } from 'react';
import ClaimInvitation from '@/features/admin/members/ClaimInvitation';

export default function ClaimInvitationPage() {
  return <Suspense fallback={<p className="py-8 text-center">正在讀取授權連結…</p>}><ClaimInvitation /></Suspense>;
}
