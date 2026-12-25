import { api } from '@/lib/api';
import type { RoleOut } from '@/features/review-shared/types';

export type RolePair = { role: string; family_id: string | null };
export type RosterInput = { name: string; email: string; assignments: RolePair[] };
export type RosterMember = {
  id: string; invitation_id: string | null; user_id: string | null;
  name: string; email: string; account_email?: string | null;
  status: 'active' | 'unclaimed'; delivery_status: 'pending' | 'sent' | 'failed' | 'legacy';
  sent_at?: string | null; roles: RoleOut[];
};
export type PreviewRow = {
  key: string; family: string; name: string; email: string; duty: string; roles: string[]; errors: string[];
};
export type RosterPreview = { families: string[]; missing_sheets: string[]; rows: PreviewRow[] };

export async function fetchRoster(termId: string): Promise<RosterMember[]> {
  return (await api.get<RosterMember[]>('/organization/roster', { params: { term_id: termId } })).data;
}
export async function previewRoster(file: File): Promise<RosterPreview> {
  const form = new FormData(); form.append('file', file);
  return (await api.post<RosterPreview>('/organization/roster/preview', form)).data;
}
export async function inviteMembers(termId: string, members: RosterInput[]) {
  return (await api.post<{ members: RosterMember[] }>('/organization/roster', { term_id: termId, members })).data;
}
export async function editRosterMember(termId: string, member: RosterMember, value: RosterInput) {
  const url = member.invitation_id ? `/organization/roster/${member.invitation_id}` : `/organization/roster/active/${member.user_id}`;
  return (await api.patch(url, { name: value.name, assignments: value.assignments }, { params: { term_id: termId } })).data;
}
export async function resendAuthorization(id: string) {
  return (await api.post(`/organization/roster/${id}/resend`, {})).data;
}
export async function invitationInfo(token: string) {
  return (await api.post<{ name: string; term_label: string; roles: RoleOut[] }>('/organization/invitation-info', { token })).data;
}
export async function claimInvitation(token: string, accountEmail: string) {
  return (await api.post('/organization/claim-invitation', { token, account_email: accountEmail })).data;
}
