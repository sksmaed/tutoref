'use client';
import { useCallback, useEffect, useState } from 'react';
import { fetchFamilies, type FamilyRow } from '@/services/review';
import { editRosterMember, fetchRoster, inviteMembers, resendAuthorization, type RosterInput, type RosterMember } from '@/services/members';

export function useMemberManagement(termId: string | null, enabled: boolean, reloadContext: () => Promise<unknown>) {
  const [rows, setRows] = useState<RosterMember[]>([]);
  const [families, setFamilies] = useState<FamilyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const reload = useCallback(async (quiet = false) => {
    if (!termId || !enabled) { setLoading(false); return; }
    if (!quiet) setLoading(true);
    try { setRows(await fetchRoster(termId)); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : '無法讀取成員，請重試。'); }
    finally { setLoading(false); }
  }, [termId, enabled]);
  useEffect(() => { void reload(); if (enabled) void fetchFamilies().then(setFamilies).catch(() => setError('無法讀取家別，請重新整理。')); }, [reload, enabled]);
  useEffect(() => {
    if (!rows.some((row) => row.status === 'unclaimed') || !enabled) return;
    const timer = window.setInterval(() => { if (!document.hidden) void reload(true); }, 10000);
    return () => window.clearInterval(timer);
  }, [rows, reload, enabled]);
  async function save(people: RosterInput[], editing?: RosterMember | null) {
    if (!termId) return false;
    setWorking(true); setError(''); setNotice('');
    try {
      if (editing) { await editRosterMember(termId, editing, people[0]); setNotice('成員角色已更新。'); }
      else {
        const result = await inviteMembers(termId, people);
        const addresses = new Set(people.map((person) => person.email.trim().toLowerCase()));
        const affected = result.members.filter((member) => addresses.has(member.email));
        const failures = affected.filter((member) => member.delivery_status === 'failed').length;
        const pending = affected.filter((member) => member.delivery_status === 'pending').length;
        setNotice(failures ? `已加入 ${affected.length} 位未認領成員，其中 ${failures} 封授權信寄送失敗，請在清單重寄。` : pending ? `已加入 ${affected.length} 位未認領成員，授權信寄送中。完成認領後才會啟用。` : `已寄送 ${affected.length} 封授權信，完成認領後才會啟用。`);
      }
      await reload(); await reloadContext(); return true;
    } catch (err) { setError(err instanceof Error ? err.message : '儲存失敗，請重試。'); return false; }
    finally { setWorking(false); }
  }
  async function resend(member: RosterMember) {
    if (!member.invitation_id) return;
    setWorking(true); setError(''); setNotice('');
    try { await resendAuthorization(member.invitation_id); await reload(); setNotice('重寄作業已完成，請確認清單中的寄信狀態。'); }
    catch (err) { setError(err instanceof Error ? err.message : '重寄失敗。'); }
    finally { setWorking(false); }
  }
  return { rows, families, loading, working, error, notice, clearError: () => setError(''), save, resend, reload };
}
