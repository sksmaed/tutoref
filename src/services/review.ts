import { api } from '@/lib/api';
import type { Round } from '@/features/review-shared/types';

/** GET /review/family-plans 的一列。 */
export interface FamilyPlan {
  submitted_rounds: number[];
  public_rounds: {id:string;number:number;result:string|null;sheet:string}[];
  pending_feedback?: boolean;
  pending_round?: number | null;
  plan_id: string;
  tp_name: string;
  writer_names: string[];
  category: string;
  grade: string;
  duration: number;
  sheet_present: boolean;
  slide_present: boolean;
  editing_status: string;
  is_excellent: boolean;
  included: boolean;
  snapshot: {
    submitted_at: string;
    sheet_present: boolean;
    slide_present: boolean;
  } | null;
  job_state: string | null;
  family_id?: string;
  family_name?: string;
  writer_ids: string[];
  is_own: boolean;
  can_edit: boolean;
  can_write: boolean;
  can_manage_scope: boolean;
  scope_included: boolean;
  eligible: boolean;
  result: string | null;
  sheet_url: string;
  slide_url: string;
  worksheets: import('./workflow').RevisionFile[];
  revision: import('./workflow').FinalRevision | null;
}

/** GET /review/family-submissions 的一列。 */
export interface FamilySubmissionProgress {
  family_id: string;
  family_name: string;
  stage: string;
  submitted: boolean;
  submitted_at: string | null;
  snapshot_count: number;
  missing_total: number;
}

export interface MissingItem {
  author_id?: string | null;
  missing_count: number;
  reason?: string;
}

export interface FamilySubmissionPayload {
  round_no?: number;
  term_id: string;
  family_id: string;
  stage: Round;
  plan_ids: string[];
  missing: MissingItem[];
  note?: string;
}

export async function fetchFamilyPlans(stage: Round): Promise<FamilyPlan[]> {
  const response = await api.get<FamilyPlan[]>('/review/family-plans', { params: { stage } });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchFamilySubmissions(stage: Round): Promise<FamilySubmissionProgress[]> {
  const response = await api.get<FamilySubmissionProgress[]>('/review/family-submissions', {
    params: { stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

/**
 * 正式送件。不可逆，且本期沒有補件流程（D3），
 * 所以一定要帶 Idempotency-Key，而且同一次操作重試要沿用同一把（§5.3）。
 */
export async function submitFamilyRound(
  payload: FamilySubmissionPayload,
  idempotencyKey: string
): Promise<unknown> {
  const response = await api.post('/review/family-submissions', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return response.data;
}

/** GET /review/jobs?assigned_to=me 的一列。 */
export interface ReviewJobRow {
  frozen: boolean;
  writer_ids: string[];
  assignment_manual: boolean;
  rubric_version: number | null;
  id: string;
  plan_id: string;
  tp_name: string;
  family: string;
  grade: string;
  duration: number;
  job_type: string;
  job_state: string;
  round_no: number;
  sheet_present: boolean;
  slide_present: boolean;
  /** assigned_to=me 才有；其他情況是 null。 */
  my_slot: string | null;
  my_review_state: string | null;
  assignments: {
    id: string;
    slot_label: string;
    reviewer_id: string;
    reviewer_name: string;
    assignment_state: string;
    /** 該 slot 的提交狀態為 submitted 或 edited。 */
    submitted?: boolean;
    drafting?: boolean;
  }[];
}

export interface RubricCheckItem {
  id: string;
  label: string;
  description: string;
  category: string;
  deduction_value: string;
  sort_order: number;
}

export interface FinalCheckItem {
  id: string;
  label: string;
  description: string;
  section: string;
  sort_order: number;
}

export interface RubricSnapshot {
  rubric_kind: string;
  version: number;
  title: string;
  scoring?: {
    base_score: string;
    potential_excellent_threshold: string;
    pass_min_score: string;
    discussion_min_score: string;
  };
  check_items?: RubricCheckItem[];
  final_check_items?: FinalCheckItem[];
}

/** 總驗工作區帶回來的初驗回饋與作者處理狀況。 */
export interface InitialFeedbackRecap {
  id: string;
  criterion: string;
  is_reference: boolean;
  body: string;
  status: string;
  responses: string[];
}

export interface ReviewSubmissionOut {
  id: string;
  review_state: string;
  submission_mode: string;
  overall_comment: string;
  private_note: string;
  checked_items: { check_item_id: string; deduction_value: string; reason: string }[];
  score: string;
  band: string;
  category_notes?: Record<string, string>;
  updated_at?: string;
}

export interface OwnFinalRecord {
  sheet_result: string;
  slide_result: string;
  sheet_failed_reason: string;
  slide_failed_reason: string;
  submitted_at: string | null;
  review_state: 'draft' | 'submitted';
  checklist: Record<string, boolean>;
  feedback_checks: Record<string, string>;
  overall_comment: string;
  updated_at: string;
}

export interface ReviewWorkspace {
  initial_feedback: InitialFeedbackRecap[];
  /** 總驗才有：自己這一 slot 已送出的判定。 */
  my_record: OwnFinalRecord | null;
  job: { id: string; job_type: string; job_state: string; round_no: number; locked: boolean; same_family: boolean; is_author: boolean };
  snapshot: {
    metadata: Record<string, unknown>;
    sheet_drive_url: string;
    slide_drive_url: string;
    sheet_present: boolean;
    slide_present: boolean;
    worksheets?: import('./workflow').RevisionFile[];
    revision_note?: string;
    initial_sheet_url?: string;
  };
  rubric: RubricSnapshot | null;
  my_slot: string | null;
  my_submission: ReviewSubmissionOut | null;
  show_live_score: boolean;
}

export interface InitialReviewPayload {
  checked_item_ids: string[];
  item_reasons: Record<string, string>;
  overall_comment: string;
  private_note: string;
  category_notes?: Record<string, string>;
}

export async function fetchMyReviewJobs(termId: string, stage: Round): Promise<ReviewJobRow[]> {
  const response = await api.get<ReviewJobRow[]>('/review/jobs', {
    params: { term_id: termId, stage, assigned_to: 'me' },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchReviewWorkspace(jobId: string): Promise<ReviewWorkspace> {
  const response = await api.get<ReviewWorkspace>(`/review/jobs/${jobId}/workspace`);
  return response.data;
}

/** 草稿自動存；只在正式提交前有效。 */
export async function saveInitialDraft(
  jobId: string,
  payload: InitialReviewPayload
): Promise<ReviewSubmissionOut> {
  const response = await api.put<ReviewSubmissionOut>(`/review/jobs/${jobId}/initial-draft`, payload);
  return response.data;
}

/** 正式提交；分數由後端算，request 刻意沒有 score 欄位。 */
export async function submitInitialReview(
  jobId: string,
  payload: InitialReviewPayload
): Promise<ReviewSubmissionOut> {
  const response = await api.post<ReviewSubmissionOut>(
    `/review/jobs/${jobId}/initial-submission`,
    payload
  );
  return response.data;
}

/* ---------------- 後台：時程 / policy / 分配 ---------------- */

export interface ScheduleRow {
  id: string;
  stage: string;
  round_no: number;
  submission_due_at: string | null;
  review_due_at: string | null;
  note?: string;
  submission_overdue: boolean;
  review_overdue: boolean;
}

export interface ScheduleItemInput {
  stage: string;
  round_no?: number;
  submission_due_at?: string | null;
  review_due_at?: string | null;
  note?: string | null;
}

export interface MemberRow {
  user_id: string;
  email: string;
  name: string;
  family_id: string | null;
  family_name: string | null;
  roles: { role: string; family_id?: string | null; family_name?: string | null }[];
}

export interface ReviewerLoadRow {
  reviewer_id: string;
  reviewer_name: string;
  job_count: number;
  points: number;
  /** submitted：該 slot 的提交狀態為 submitted 或 edited。 */
  jobs: { job_id: string; tp_name: string; slot_label: string; points: number; submitted?: boolean }[];
}

export interface AssignmentInput {
  job_id: string;
  slot_label: string;
  reviewer_id: string | null;
}

export async function fetchSchedules(termId: string): Promise<ScheduleRow[]> {
  const response = await api.get<ScheduleRow[]>('/review/schedules', { params: { term_id: termId } });
  return Array.isArray(response.data) ? response.data : [];
}

export async function updateSchedules(
  termId: string,
  items: ScheduleItemInput[], confirm_close=false
): Promise<ScheduleRow[]> {
  const response = await api.put<ScheduleRow[]>('/review/schedules', { term_id: termId, items, confirm_close });
  return response.data;
}

export async function fetchPolicy(termId: string): Promise<Record<string, boolean>> {
  const response = await api.get<Record<string, boolean>>(`/organization/terms/${termId}/policy`);
  return response.data;
}

export async function patchPolicy(
  termId: string,
  values: Record<string, boolean>
): Promise<Record<string, boolean>> {
  const response = await api.patch<Record<string, boolean>>(`/organization/terms/${termId}/policy`, {
    values,
  });
  return response.data;
}

/** 後台檢視全部任務（需要 review.manage）。 */
export async function fetchAllJobs(termId: string, stage: Round): Promise<ReviewJobRow[]> {
  const response = await api.get<ReviewJobRow[]>('/review/jobs', {
    params: { term_id: termId, stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchReviewerLoad(termId: string, stage: Round): Promise<ReviewerLoadRow[]> {
  const response = await api.get<ReviewerLoadRow[]>('/review/assignments/reviewer-load', {
    params: { term_id: termId, stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchMembers(termId: string): Promise<MemberRow[]> {
  const response = await api.get<MemberRow[]>('/organization/members', { params: { term_id: termId } });
  return Array.isArray(response.data) ? response.data : [];
}

/** 分配草稿批次儲存；reviewer 仍看不到，要 publish 之後才看得到。 */
export async function saveAssignments(
  termId: string,
  items: AssignmentInput[]
): Promise<{ saved: number; warnings: { job_id: string; message: string }[] }> {
  const response = await api.put<{ saved: number; warnings: { job_id: string; message: string }[] }>(
    '/review/assignments/bulk',
    { term_id: termId, items }
  );
  return response.data;
}

export async function publishAssignments(
  termId: string,
  stage: Round,
  options: { title?: string; body?: string; send_email?: boolean } = {}
): Promise<unknown> {
  const response = await api.post('/review/assignments/publish', {
    term_id: termId,
    stage,
    ...options,
  });
  return response.data;
}

/* ---------------- 後台：驗收結果 ---------------- */

export interface FinalDecisionOut {
  locked_at: string | null;
  decision: string;
  result_state: string;
  reason: string;
  decided_at: string | null;
  needs_reconfirmation?: boolean;
}

export interface FinalRecord {
  sheet_result: string;
  slide_result: string;
  sheet_failed_reason: string;
  slide_failed_reason: string;
}

export interface ResultRow {
  can_open: boolean;
  target_round: number;
  consumed: boolean;
  publications: {id:string;by:string;at:string;correction:boolean;value:string;email:boolean}[];
  recipients: string[];
  round_no: number;
  public_value: string | null;
  corrections: {old:string; new?:string; reason:string; actor:string; at:string; locked_by?:string; locked_at?:string}[];
  /** 總驗才有：教案紙 / 投影片各自的判定。 */
  records?: Record<string, FinalRecord>;
  job_id: string;
  plan_id: string;
  tp_name: string;
  family: string;
  score_a: string | null;
  score_b: string | null;
  scores: Record<string, string>;
  average: string | null;
  band: string | null;
  job_state: string;
  final_decision: FinalDecisionOut | null;
  feedback_progress: { total: number; todo: number; done: number };
  result_published: boolean;
}

export interface FeedbackItemRow {
  is_reference?: boolean;
  criterion?: string;
  reviewer_label?: string;
  id: string;
  job_id: string;
  body: string;
  status: string;
  reviewer_name?: string | null;
  responses: { body: string; status: string; created_at: string }[];
}

export async function fetchResults(termId: string, stage: Round): Promise<ResultRow[]> {
  const response = await api.get<ResultRow[]>('/review/results', {
    params: { term_id: termId, stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function setDecision(
  jobId: string,
  decision: 'passed' | 'remedial',
  options: { reason?: string; force?: boolean } = {}
): Promise<FinalDecisionOut> {
  const response = await api.put<FinalDecisionOut>(`/review/jobs/${jobId}/decision`, {
    decision,
    reason: options.reason ?? '',
    force: options.force ?? false,
  });
  return response.data;
}

export async function confirmDecision(jobId: string): Promise<FinalDecisionOut> {
  const response = await api.post<FinalDecisionOut>(`/review/jobs/${jobId}/decision/confirm`, {});
  return response.data;
}

export async function lockDecision(jobId: string): Promise<FinalDecisionOut> {
  const response = await api.post<FinalDecisionOut>(`/review/jobs/${jobId}/decision/lock`, {});
  return response.data;
}

/** 教案組長或管理帳號須填寫理由才能解鎖。 */
export async function unlockDecision(jobId: string, reason: string): Promise<FinalDecisionOut> {
  const response = await api.post<FinalDecisionOut>(`/review/jobs/${jobId}/decision/unlock`, { reason });
  return response.data;
}

export async function publishResults(
  termId: string,
  stage: Round,
  jobIds: string[],
  options: { title?: string; body?: string; send_email?: boolean } = {}
): Promise<{ announcement_id: string; published_at: string }> {
  const response = await api.post<{ announcement_id: string; published_at: string }>(
    '/review/results/publish',
    { term_id: termId, stage, job_ids: jobIds, ...options }, {headers:{"Idempotency-Key":crypto.randomUUID()}}
  );
  return response.data;
}

export async function fetchFeedbackItems(jobId: string): Promise<FeedbackItemRow[]> {
  const response = await api.get<FeedbackItemRow[]>('/review/feedback-items', {
    params: { job_id: jobId },
  });
  return Array.isArray(response.data) ? response.data : [];
}

/* ---------------- 作者端 ---------------- */

export interface AuthorJobRow {
  id: string;
  plan_id: string;
  tp_name: string;
  family: string;
  job_type: string;
  job_state: string;
  round_no: number;
  sheet_present: boolean;
  slide_present: boolean;
  editing_status: string;
  feedback_progress: { total: number; todo: number; done: number };
  result_published: boolean;
  /** 只有結果發布之後才有值。 */
  decision: string | null;
  /** 只有 policy.show_raw_score_to_author 才會出現。 */
  average?: string | null;
}

export type FeedbackStatus = 'todo' | 'changed' | 'partially_changed' | 'not_changed';

export async function fetchAuthorJobs(termId: string, stage: Round): Promise<AuthorJobRow[]> {
  const response = await api.get<AuthorJobRow[]>('/review/jobs', {
    params: { term_id: termId, stage, author: 'me' },
  });
  return Array.isArray(response.data) ? response.data : [];
}

/** 非 todo 的狀態一定要附說明，前端擋一次，後端也擋。 */
export async function updateFeedbackStatus(
  itemId: string,
  status: FeedbackStatus,
  responseBody: string
): Promise<FeedbackItemRow> {
  const response = await api.patch<FeedbackItemRow>(`/review/feedback-items/${itemId}`, {
    status,
    response_body: responseBody,
  });
  return response.data;
}

/** 上傳總驗修改版教案紙；後端排背景工作換 Drive 檔案，舊檔保留給 snapshot。 */
export async function uploadRevisedSheet(planId: string, file: File): Promise<{ message: string }> {
  const form = new FormData();
  form.append('sheet_pdf', file);
  const response = await api.post<{ status: string; message: string }>(
    `/teaching-plan/detail/${planId}/sheet`,
    form
  );
  return response.data;
}

export interface FinalRecordPayload {
  sheet_result: 'passed' | 'failed' | '';
  slide_result: 'passed' | 'failed' | '';
  sheet_failed_reason?: string;
  slide_failed_reason?: string;
  checklist?: Record<string, boolean>;
  feedback_checks?: Record<string, string>;
  overall_comment?: string;
}

export async function saveFinalDraft(jobId: string, payload: FinalRecordPayload) { return (await api.put(`/review/jobs/${jobId}/final-draft`, payload)).data; }

/** 總驗判定：教案紙 / 投影片各自通過或未通過，未通過必填理由（後端也擋）。 */
export async function submitFinalRecord(jobId: string, payload: FinalRecordPayload): Promise<unknown> {
  const response = await api.post(`/review/jobs/${jobId}/final-record`, payload);
  return response.data;
}

/* ---------------- 後台：成員 / 教案 / 標準 ---------------- */

export interface TermRow {
  id: string;
  label: string;
  academic_year: string;
  semester_period: string;
  is_active: boolean;
  is_readonly: boolean;
}

export interface FamilyRow {
  id: string;
  name: string;
}

export interface MemberUpsertInput {
  email: string;
  name?: string;
  family_id: string;
  roles?: { role: string; family_id?: string | null }[];
}

export interface MemberPatchInput {
  user_id: string;
  revoke_roles?: { role: string; family_id?: string | null }[];
}

export async function fetchTerms(): Promise<TermRow[]> {
  const response = await api.get<TermRow[]>('/organization/terms');
  return Array.isArray(response.data) ? response.data : [];
}

export async function fetchFamilies(): Promise<FamilyRow[]> {
  const response = await api.get<FamilyRow[]>('/organization/families');
  return Array.isArray(response.data) ? response.data : [];
}

export async function upsertMembers(termId: string, members: MemberUpsertInput[]): Promise<MemberRow[]> {
  const response = await api.post<MemberRow[]>('/organization/members', { term_id: termId, members });
  return response.data;
}

export async function patchMembers(termId: string, items: MemberPatchInput[]): Promise<MemberRow[]> {
  const response = await api.patch<MemberRow[]>('/organization/members', { term_id: termId, items });
  return response.data;
}

export async function cloneMembersFromTerm(fromTermId: string, toTermId: string): Promise<unknown> {
  const response = await api.post('/organization/members/clone-from-term', {
    from_term_id: fromTermId,
    to_term_id: toTermId,
  });
  return response.data;
}

export async function setPlanExcellent(planId: string, isExcellent: boolean): Promise<unknown> {
  const response = await api.patch(`/review/plans/${planId}/excellent`, { is_excellent: isExcellent });
  return response.data;
}

/** 一次批量設定優良教案；任一 id 不存在就整批不改（404），一次最多 200 筆。 */
export async function setPlansExcellent(planIds: string[], isExcellent: boolean): Promise<{ updated: number }> {
  const response = await api.patch<{ updated: number }>('/review/plans/excellent', {
    plan_ids: planIds,
    is_excellent: isExcellent,
  });
  return response.data;
}

/** 教案組一次取得全團本輪教案（依家別、建立時間排序）；沒有 review.manage 時只會回自己的家。 */
export async function fetchAllFamilyPlans(stage: Round): Promise<FamilyPlan[]> {
  const response = await api.get<FamilyPlan[]>('/review/family-plans', {
    params: { all_families: true, stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

/** 後台檢視某一家的教案；家長只拿得到自己家的，教案組可指定 family_id。 */
export async function fetchFamilyPlansFor(familyId: string, stage: Round): Promise<FamilyPlan[]> {
  const response = await api.get<FamilyPlan[]>('/review/family-plans', {
    params: { family_id: familyId, stage },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export interface RubricVersionRow {
  description?: string;
  published_by_name?: string | null;
  id: string;
  version: number;
  title: string;
  status: string;
  published_at: string | null;
  content_snapshot: RubricSnapshot;
}

export interface RubricRow {
  id: string;
  kind: 'initial' | 'final';
  name: string;
  description: string;
  is_active: boolean;
  versions: RubricVersionRow[];
}

export interface RubricItemInput {
  label: string;
  description?: string;
  category?: string;
  section?: string;
  deduction_value?: number | null;
  sort_order?: number;
}

export async function fetchRubrics(termId: string): Promise<RubricRow[]> {
  const response = await api.get<RubricRow[]>('/review/rubrics', { params: { term_id: termId } });
  return Array.isArray(response.data) ? response.data : [];
}

export async function createRubricVersion(payload: {
  rubric_id: string;
  kind: 'initial' | 'final';
  title?: string;
  description?: string;
  items: RubricItemInput[];
  scoring?: Record<string, number> | null;
  activate?: boolean;
}): Promise<unknown> {
  const response = await api.post('/review/rubric-versions', payload);
  return response.data;
}

/**
 * 替還沒有標準的一期開一份 v1。內容沿用上一期的啟用版本, 沒有上一期就用規格預設,
 * 組長不用從零手打二十項。
 */
export async function bootstrapRubric(payload: {
  term_id: string;
  kind: 'initial' | 'final';
}): Promise<RubricRow> {
  const response = await api.post<RubricRow>('/review/rubrics/bootstrap', payload);
  return response.data;
}

/* ---------------- 公告 ---------------- */

export type AnnouncementType =
  | 'general'
  | 'schedule'
  | 'open_assignment'
  | 'publish_initial_result'
  | 'publish_final_result'
  | 'remedial';

export interface AnnouncementRow {
  failed_count: number;
  audience_roles?: string[];
  audience_families?: string[];
  actions?: string[];
  stage?: Round | '';
  is_read?: boolean;
  dismissed?: boolean;
  id: string;
  announcement_type: AnnouncementType;
  title: string;
  body: string;
  audience: string;
  state: string;
  published_at: string | null;
  published_by_name: string | null;
  send_email?: boolean;
  updated_at?: string;
}

export const ANNOUNCEMENT_TYPE_LABEL: Record<AnnouncementType, string> = {
  general: '一般公告',
  schedule: '驗收時程',
  open_assignment: '開放驗收任務',
  publish_initial_result: '初驗結果',
  publish_final_result: '總驗結果',
  remedial: '補驗通知',
};

export async function fetchAnnouncements(params: {
  termId?: string;
  type?: AnnouncementType;
} = {}): Promise<AnnouncementRow[]> {
  const response = await api.get<AnnouncementRow[]>('/review/announcements', {
    params: { term_id: params.termId, announcement_type: params.type },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function publishAnnouncement(payload: {
  term_id: string;
  announcement_type: AnnouncementType;
  title: string;
  body?: string;
  audience?: string;
  send_email?: boolean;
}): Promise<AnnouncementRow> {
  const response = await api.post<AnnouncementRow>('/review/announcements', payload);
  return response.data;
}

export async function fetchAnnouncement(id: string): Promise<AnnouncementRow> {
  const response = await api.get<AnnouncementRow>(`/review/announcements/${id}`);
  return response.data;
}

/* 公告草稿：只有建立者看得到、改得到；已發布的公告不能再編輯或重發。 */

export interface AnnouncementDraftInput {
  term_id: string;
  announcement_type: AnnouncementType;
  title: string;
  body?: string;
  send_email?: boolean;
}

export async function saveAnnouncementDraft(payload: AnnouncementDraftInput): Promise<AnnouncementRow> {
  const response = await api.post<AnnouncementRow>('/review/announcements', { ...payload, draft: true });
  return response.data;
}

export async function fetchAnnouncementDrafts(termId: string): Promise<AnnouncementRow[]> {
  const response = await api.get<AnnouncementRow[]>('/review/announcements/drafts', {
    params: { term_id: termId },
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function updateAnnouncementDraft(
  id: string,
  patch: Partial<Omit<AnnouncementDraftInput, 'term_id'>>
): Promise<AnnouncementRow> {
  const response = await api.patch<AnnouncementRow>(`/review/announcements/${id}`, patch);
  return response.data;
}

export async function publishAnnouncementDraft(id: string): Promise<AnnouncementRow> {
  const response = await api.post<AnnouncementRow>(`/review/announcements/${id}/publish`, {});
  return response.data;
}

export interface JobReviewRow {
  category_notes?: Record<string, string>;
  slot_label: string;
  reviewer_name: string;
  /** null 代表這一格還沒提交（草稿不算）。 */
  review_state: string | null;
  score: string | null;
  band: string | null;
  overall_comment: string;
  private_note: string;
  checked_items: { label: string; category: string; deduction_value: string; reason: string }[];
  record: (FinalRecord & { overall_comment?: string; checklist?: Record<string, boolean>; feedback_checks?: Record<string, string> }) | null;
}

/** 教案組查看所有 reviewer 各自寫了什麼；作者端不會用到這支。 */
export async function fetchJobReviews(jobId: string): Promise<JobReviewRow[]> {
  const response = await api.get<JobReviewRow[]>(`/review/jobs/${jobId}/reviews`);
  return Array.isArray(response.data) ? response.data : [];
}

export async function batchDecision(job_ids: string[], decision?: 'passed' | 'remedial') {
  const { data } = await api.post<{ failures: string[] }>('/review/results/batch', { job_ids, decision });
  if (data.failures.length) throw new Error('整批未變更。' + data.failures.join('；'));
}

export async function publishCorrections(rows:ResultRow[], key:string) {
  const versions = Object.fromEntries(rows.map(row=>[row.job_id,row.final_decision?.locked_at]));
  await api.post('/review/results/corrections',versions,{headers:{'Idempotency-Key':key}});
}

export async function openRemedialBatch(rows: ResultRow[]) {
  return (await api.post<{round_no:number;count:number}>('/review/remedial-rounds',{
    ids:rows.map(row=>row.job_id),round_no:rows[0].target_round
  })).data;
}

export async function publishCorrection(row: ResultRow, key: string) {
  await api.post(`/review/jobs/${row.job_id}/correction`, { locked_at: row.final_decision?.locked_at }, { headers: {'Idempotency-Key': key} });
}

export interface RemedialItem { id:string; tp_name:string; round_no:number; assigned:boolean; state:string }
export async function remedialRounds(term_id:string) {
  return (await api.get<RemedialItem[]>('/review/remedial-rounds',{params:{term_id}})).data;
}
export async function openRemedial(id:string) {
  await api.post(`/review/jobs/${id}/remedial`,{});
}

export type Delivery = {history:{at:string;retry:boolean;sent:number;failed:number}[];sent:number;pending:number;failed:{email:string;reason:string}[]};
export async function announcementDelivery(id:string,retry=false) {
  const url=`/review/announcements/${id}`;
  return (retry ? await api.post<Delivery>(url+'/retry',{}) : await api.get<Delivery>(url+'/delivery')).data;
}
