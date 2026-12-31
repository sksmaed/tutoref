import { api } from '@/lib/api';
import type { Round } from '@/features/review-shared/types';

export type WorkflowStep = 'submit' | 'assign' | 'progress' | 'results';
export interface RoundProgress {
  open: boolean; jobs: number; tasks: number; completed: number; families_submitted: number;
  assigned_jobs: number; assignment_published: boolean; all_reviews_done: boolean; locked: number;
  result_published: boolean; current_step: WorkflowStep;
}
export interface WorkflowOverview { rounds: Record<Round, RoundProgress>; upload_locked: boolean; upload_lock_changed_at: string | null }
export interface AuthorWorkflowPlan {
  plan_id: string; job_id: string | null; tp_name: string; family: string; family_id: string; category: string;
  submitted: boolean; result_published: boolean; decision: string | null; scope_included: boolean; eligible: boolean;
  feedback_total: number; feedback_done: number; can_respond: boolean; revision: FinalRevision | null; final_submitted: boolean;
}
export async function fetchAuthorWorkflow(stage: Round) { return (await api.get<AuthorWorkflowPlan[]>('/review/workflow/author-plans', { params: { stage } })).data; }
export interface ReviewerPerson { user_id: string; name: string; email: string; families: { id: string; name: string }[] }
export async function fetchReviewerPool(termId: string) { return (await api.get<ReviewerPerson[]>('/review/reviewer-pool', { params: { term_id: termId } })).data; }
export interface RevisionFile { id: string; name: string; size: number; url: string }
export interface FinalRevision { sheet: RevisionFile | null; slide: RevisionFile | null; worksheets: RevisionFile[]; note: string; uploaded_at: string | null }
export interface RubricDraft { content: Record<string, unknown>; source: string; source_details: Record<string, string>[]; updated_at?: string }
export interface RubricImport { content: Record<string, unknown>; sources: Record<string, string>[]; warnings: string[]; filename: string }
export interface WorkflowAnnouncement {
  round_no?:number;
  term_id: string; stage: Round; title: string; body: string; announcement_type: string; audience: string;
  audience_roles: string[]; audience_families: string[]; send_email: boolean; open_assignments: boolean; open_results: boolean;
}

export async function fetchWorkflow(termId: string) { return (await api.get<WorkflowOverview>('/review/workflow/overview', { params: { term_id: termId } })).data; }
export async function toggleUploadLock(termId: string, locked: boolean) { return (await api.put('/review/workflow/upload-lock', { term_id: termId, locked })).data; }
export async function setPlanScope(planId: string, stage: Round, included: boolean) { return (await api.put(`/review/plans/${planId}/scope`, { stage, included })).data; }
export async function getFinalRevision(planId: string) { return (await api.get<FinalRevision | null>(`/review/plans/${planId}/final-revision`)).data; }
export async function uploadRevisionFile(planId: string, kind: 'sheet' | 'slide' | 'worksheet', file: File) {
  const form = new FormData(); form.append('kind', kind); form.append('file', file);
  return (await api.post<RevisionFile>(`/review/plans/${planId}/revision-files`, form)).data;
}
export async function saveFinalRevision(planId: string, revision: FinalRevision) {
  return (await api.put<FinalRevision>(`/review/plans/${planId}/final-revision`, { sheet_id: revision.sheet?.id, slide_id: revision.slide?.id, worksheet_ids: revision.worksheets.map(file => file.id), note: revision.note })).data;
}
export async function automaticAssignments(termId: string, stage: Round, mode: 'fill' | 'balance' | 'reuse', count: number, round_no=1) {
  return (await api.post<{ suggestions?: Record<string,string[]>; changed: number; unfilled: { name: string; assigned: number; requested: number }[]; loads: Record<string, number> }>('/review/assignments/automatic', { term_id: termId, stage, mode, count, round_no })).data;
}
export async function fetchRubricDraft(termId: string, kind: Round) { return (await api.get<RubricDraft | null>('/review/rubric-draft', { params: { term_id: termId, kind } })).data; }
export async function saveRubricDraft(termId: string, kind: Round, draft: RubricDraft) { return (await api.put<RubricDraft>('/review/rubric-draft', draft, { params: { term_id: termId, kind } })).data; }
export async function discardRubricDraft(termId: string, kind: Round) { return api.delete('/review/rubric-draft', { params: { term_id: termId, kind } }); }
export async function importRubricDocument(termId: string, kind: Round, file: File) {
  const form = new FormData(); form.append('term_id', termId); form.append('kind', kind); form.append('file', file);
  return (await api.post<RubricImport>('/review/rubrics/import-preview', form, { timeout: 120_000 })).data;
}
export async function publishWorkflowAnnouncement(value: WorkflowAnnouncement, key: string) { return (await api.post('/review/workflow/announcements', value, { headers: { 'Idempotency-Key': key } })).data; }
export async function previewAnnouncementRecipients(value: WorkflowAnnouncement) { return (await api.post<{ id: string; name: string; email: string }[]>('/review/announcement-recipients', value)).data; }
export async function markAnnouncementRead(id?: string, dismiss = false) { return api.post('/review/announcement-read', { announcement_id: id, dismiss }); }
export async function bulkUpdatePlans(value: { plan_ids: string[]; category?: string; family_id?: string; is_excellent?: boolean }) {
  return (await api.patch<{ updated: number; family_skipped: string[] }>('/review/plans/bulk-update', value)).data;
}
export interface ManagedPlan { id: string; tp_name: string; writer_names: string[]; family_id: string | null; family: string; term: string; category: string; grade: string; duration: number; status: string; is_excellent: boolean; family_locked: boolean }
export async function fetchManagedPlans(q: string, termId: string, page: number) {
  return (await api.get<{ rows: ManagedPlan[]; total: number; page: number; pages: number }>('/review/workflow/plans', { params: { q, term_id: termId || undefined, page } })).data;
}
