'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { useTermContext } from '@/features/review-shared/useTermContext';
import type { Round } from '@/features/review-shared/types';
import { fetchFamilies, type FamilyRow } from '@/services/review';
import { fetchWorkflow, previewAnnouncementRecipients, publishWorkflowAnnouncement, type WorkflowAnnouncement, type WorkflowOverview } from '@/services/workflow';

export type AnnouncementTemplate = 'schedule' | 'result' | 'remedial' | 'general';
const TEMPLATES = [{ key: 'schedule', label: '驗收開始通知' }, { key: 'result', label: '結果公告' }, { key: 'remedial', label: '補驗通知' }, { key: 'general', label: '一般公告' }] as const;
const ROLES = [{ key: 'writer', label: '撰寫者' }, { key: 'parent', label: '家長' }, { key: 'reviewer', label: '驗收者' }, { key: 'leader', label: '教案組長' }];
const INPUT = 'mt-2 w-full rounded-lg border border-black-200 bg-white px-3 py-2 text-[15px] focus:border-primary-900';

function template(termId: string, termLabel: string, stage: Round, kind: AnnouncementTemplate): WorkflowAnnouncement {
  const round = stage === 'initial' ? '初驗' : '總驗';
  const titles = { schedule: `${termLabel}${round}驗收任務已開放`, result: `${termLabel}${round}結果公告`, remedial: `${termLabel}${round}補驗通知`, general: '' };
  const bodies = { schedule: `${round}分配已完成，請驗收者至「我的驗收任務」進行驗收。請於本期驗收截止前提交。`, result: stage === 'initial' ? '請查看初驗結果及回饋。通過的教案可準備總驗修改版，需補驗者請等候教案組開啟下一輪。' : '總驗結果已確認。通過的教案已收錄到教案檢索；撰寫者可至我的驗收任務查看結果，家長可查看家內教案結果。', remedial: '請相關撰寫者依驗收回饋修改，並與家長及教案組確認補驗安排。', general: '' };
  return { term_id: termId, stage, title: titles[kind], body: bodies[kind], announcement_type: kind === 'schedule' ? 'open_assignment' : kind === 'result' ? `publish_${stage}_result` : kind, audience: 'all', audience_roles: kind === 'schedule' ? ['reviewer'] : kind === 'result' || kind === 'remedial' ? ['writer', 'parent'] : [], audience_families: [], send_email: true, open_assignments: false, open_results: false };
}

export function WorkflowAnnouncementDialog({ open, initialRound = 'initial', initialTemplate = 'general', onClose, onPublished }: { open: boolean; initialRound?: Round; initialTemplate?: AnnouncementTemplate; onClose: () => void; onPublished: () => Promise<void> }) {
  const { context, reload: reloadContext } = useTermContext();
  const termId = context?.current_term?.id ?? '', termLabel = context?.current_term?.label ?? '';
  const [kind, setKind] = useState<AnnouncementTemplate>(initialTemplate), [value, setValue] = useState<WorkflowAnnouncement>(() => template(termId, termLabel, initialRound, initialTemplate));
  const [families, setFamilies] = useState<FamilyRow[]>([]), [overview, setOverview] = useState<WorkflowOverview | null>(null);
  const [recipients, setRecipients] = useState<{ id: string; name: string; email: string }[]>([]), [previewing, setPreviewing] = useState(false);
  const [working, setWorking] = useState(false), [error, setError] = useState('');
  const idempotency = useRef<string | null>(null);
  useEffect(() => { idempotency.current = null; }, [value]);
  useEffect(() => {
    if (!open || !termId) return;
    let active = true; setError(''); setKind(initialTemplate); setOverview(null); idempotency.current = null;
    Promise.all([fetchFamilies(), fetchWorkflow(termId)]).then(([rows, progress]) => {
      if (!active) return; setFamilies(rows); setOverview(progress);
      const state = progress.rounds[initialRound];
      const draft = template(termId, termLabel, initialRound, initialTemplate);
      draft.open_assignments = initialTemplate === 'schedule' && state.jobs > 0 && state.assigned_jobs === state.jobs && !state.assignment_published;
      draft.open_results = initialTemplate === 'result' && state.jobs > 0 && state.locked === state.jobs && !state.result_published;
      setValue(draft);
    }).catch(err => { if (active) setError(err instanceof Error ? err.message : '無法載入公告設定'); });
    return () => { active = false; };
  }, [open, termId, termLabel, initialRound, initialTemplate]);
  useEffect(() => {
    if (!open || !value.term_id) return;
    let active = true; setPreviewing(true);
    const timer = window.setTimeout(() => { previewAnnouncementRecipients(value).then(rows => { if (active) setRecipients(rows); }).catch(err => { if (active) { setRecipients([]); setError(err instanceof Error ? err.message : '無法預覽公告對象'); } }).finally(() => { if (active) setPreviewing(false); }); }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, value]);
  function choose(stage: Round, selected: AnnouncementTemplate) {
    const draft = template(termId, termLabel, stage, selected), progress = overview?.rounds[stage];
    draft.open_assignments = selected === 'schedule' && !!progress && progress.jobs > 0 && progress.assigned_jobs === progress.jobs && !progress.assignment_published;
    draft.open_results = selected === 'result' && !!progress && progress.jobs > 0 && progress.locked === progress.jobs && !progress.result_published;
    idempotency.current = null; setKind(selected); setValue(draft); setError('');
  }
  async function publish() {
    setWorking(true); setError(''); idempotency.current ??= crypto.randomUUID();
    try { await publishWorkflowAnnouncement(value, idempotency.current); await reloadContext(); await onPublished(); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : '發布失敗，請重試'); }
    finally { setWorking(false); }
  }
  const progress = overview?.rounds[value.stage];
  const tasksReady = !!progress && progress.jobs > 0 && progress.assigned_jobs === progress.jobs && !progress.assignment_published;
  const resultsReady = !!progress && progress.jobs > 0 && progress.locked === progress.jobs && !progress.result_published;
  function toggle(key: 'audience_roles' | 'audience_families', id: string) { setValue({ ...value, [key]: value[key].includes(id) ? value[key].filter(item => item !== id) : [...value[key], id] }); }
  return <Dialog open={open} onClose={onClose} busy={working} title="新增公告" size="lg" footer={<><button className={BTN} disabled={working} onClick={onClose}>取消</button><button className={BTN_PRIMARY} disabled={working || previewing || !overview || !recipients.length || !value.title.trim() || !value.body.trim()} onClick={() => void publish()}>{working ? '發布中…' : '發布公告'}</button></>}>
    <fieldset disabled={working} className="space-y-5 font-['Noto_Sans_TC'] text-[15px]">
      <div><p className="mb-2 font-semibold">公告輪次</p><div className="flex gap-2">{(['initial', 'final'] as const).map(stage => <button type="button" aria-pressed={value.stage === stage} key={stage} className={value.stage === stage ? BTN_PRIMARY : BTN} onClick={() => choose(stage, kind)}>{stage === 'initial' ? '初驗' : '總驗'}</button>)}</div></div>
      <div><p className="mb-2 font-semibold">常用模板</p><div className="flex flex-wrap gap-2">{TEMPLATES.map(item => <button type="button" key={item.key} aria-pressed={kind === item.key} className={kind === item.key ? BTN_PRIMARY : BTN} onClick={() => choose(value.stage, item.key)}>{item.label}</button>)}</div></div>
      <div className="space-y-3"><p className="font-semibold">公告對象</p>{value.open_results || value.open_assignments ? <p>{value.open_results?"僅通知受影響教案的撰寫者與對應家長。":"僅通知本輪被指派的驗收者。"}</p> : <><div className="flex flex-wrap gap-4"><button type="button" className="text-[14px] text-primary-900 underline" onClick={() => setValue({ ...value, audience_roles: [] })}>全體成員</button>{ROLES.map(role => <label key={role.key} className="flex items-center gap-2 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-primary-900" checked={value.audience_roles.includes(role.key)} onChange={() => toggle('audience_roles', role.key)} />{role.label}</label>)}</div><div className="flex flex-wrap gap-4"><button type="button" className="text-[14px] text-primary-900 underline" onClick={() => setValue({ ...value, audience_families: [] })}>全部家別</button>{families.map(family => <label key={family.id} className="flex items-center gap-2 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-primary-900" checked={value.audience_families.includes(family.id)} onChange={() => toggle('audience_families', family.id)} />{family.name}</label>)}</div></>}<div aria-live="polite" className="rounded-lg bg-black-100 p-3 text-[13px] leading-6">{previewing ? '正在核對公告對象…' : `預計 ${recipients.length} 位成員會收到${recipients.length ? `：${recipients.map(item => item.name || item.email).join('、')}` : ''}`}</div></div>
      <label className="block font-medium">公告標題<input className={INPUT} value={value.title} onChange={event => setValue({ ...value, title: event.target.value })} /></label><label className="block font-medium">公告內容<textarea className={`${INPUT} min-h-32 font-normal`} value={value.body} onChange={event => setValue({ ...value, body: event.target.value })} /></label>
      <div className="space-y-3 rounded-lg border border-black-200 p-4"><p className="font-semibold">發布設定</p><label className="flex items-start gap-3 text-[14px]"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" checked={value.send_email} onChange={event => setValue({ ...value, send_email: event.target.checked })} />寄送 Email 通知公告對象</label>
        <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" disabled={!tasksReady} checked={value.open_assignments || !!progress?.assignment_published} onChange={event => setValue({ ...value, open_assignments: event.target.checked, open_results: false })} /><span>同步開放本輪驗收任務<small className="block text-black-500">{progress?.assignment_published ? '本輪任務已開放' : tasksReady ? '發布後驗收者即可查看指派任務' : '請先完成並儲存每份教案的分配'}</small></span></label>
        <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-900" disabled={!resultsReady} checked={value.open_results || !!progress?.result_published} onChange={event => setValue({ ...value, open_results: event.target.checked, open_assignments: false })} /><span>同步開放本輪驗收結果<small className="block text-black-500">{progress?.result_published ? '本輪結果已公告' : resultsReady ? '發布後撰寫者與家長才看得到結果' : '所有結果確認並鎖定後才能開放'}</small></span></label>
      </div>
    </fieldset>{error && <p role="alert" className="mt-4 rounded-lg bg-status-alert-bg p-3 text-status-alert">{error}</p>}
  </Dialog>;
}
