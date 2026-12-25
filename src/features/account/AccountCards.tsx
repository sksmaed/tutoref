'use client';

import React from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { KeyValueList } from '@/components/ui/Dialog';
import { ROLE_LABEL } from '@/components/layout/user-display';
import { StatusChip } from '@/features/review-shared/StatusChip';
import type { TermContext } from '@/features/review-shared/types';
import type { UserResp } from '@/services/auth';

/** 基本資訊（v13 `renderAccount()`）。姓名可改，email 不開放自行修改。 */
export function ProfileCard({
  user,
  editing,
  name,
  onNameChange,
  error,
}: {
  user: UserResp | null;
  editing: boolean;
  name: string;
  onNameChange: (value: string) => void;
  error: string | null;
}) {
  return (
    <Card className="border-0 px-6 py-7 shadow-[0_3px_12px_rgba(0,0,0,0.08)] md:px-9 md:py-8">
      <dl className="grid grid-cols-1 gap-6 font-['Noto_Sans_TC'] text-[14px] text-black-900 sm:grid-cols-2">
        <div>
          <dt className="mb-3 font-bold"><label htmlFor={editing ? 'profile-name' : undefined}>名稱</label></dt>
          <dd>
            {editing ? (
              <>
                <input id="profile-name" autoFocus value={name} maxLength={255}
                  onChange={(event) => onNameChange(event.target.value)} aria-invalid={!!error} aria-describedby={error ? 'profile-name-error' : undefined}
                  className="w-full rounded-lg border border-black-200 px-3 py-2 outline-none focus:border-primary-900 focus:ring-1 focus:ring-primary-900" />
                {error && <p id="profile-name-error" role="alert" className="mt-2 text-[12px] text-status-alert">{error}</p>}
              </>
            ) : user?.name?.trim() || <span className="text-black-500">尚未填寫</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="mb-3 font-bold">信箱</dt>
          <dd className="break-all">{user?.email ?? '—'}</dd>
        </div>
      </dl>
    </Card>
  );
}
/** 本期身份（v13 `identityCard()`）：期別、家別與角色由教案組在成員管理維護。 */
export function IdentityCard({ context }: { context: TermContext | null }) {
  const roles = Array.from(new Set((context?.roles ?? []).map((role) => ROLE_LABEL[role.role] ?? role.role)));
  return (
    <Card>
      <CardHeader title="本期身份" description="角色、家別與期別由教案組維護。" />
      <KeyValueList
        items={[
          { label: '期別', value: context?.current_term?.label ?? '—' },
          { label: '家別', value: context?.membership?.family_name ?? '—' },
          {
            label: '角色',
            value: roles.length ? (
              <span className="flex flex-wrap gap-[6px]">
                {roles.map((role) => (
                  <StatusChip key={role} status={role} tone="active" />
                ))}
              </span>
            ) : (
              '本期沒有指派角色'
            ),
          },
        ]}
      />
    </Card>
  );
}
