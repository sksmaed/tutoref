import axios from "axios";
import { VersionResponse } from "@/types/api";
import { CSRF_HEADER_NAME, ensureCsrfToken, isUnsafeMethod } from "@/lib/csrf";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v2",
  withCredentials: true, // 關鍵：送/收 Session Cookie
});

let currentTermId: string | undefined;

export function setRequestTerm(termId?: string) {
  currentTermId = termId;
}

// 跨網域（frontend/backend 不同 host）下 axios 不會自動帶 XSRF header，
// 手動幫每個會改資料的請求加上 X-CSRFToken。
api.interceptors.request.use(async config => {
  if (isUnsafeMethod(config.method)) {
    if (currentTermId && /^[/](review[/]|organization[/]|teaching-plan[/](upload-file|detail[/]))/.test(config.url ?? "")) {
      config.headers.set("X-Tutoref-Term", currentTermId);
    }
    config.headers.set("X-Device-Time", new Date().toISOString());
    const token = await ensureCsrfToken();
    if (token) {
      config.headers.set(CSRF_HEADER_NAME, token);
    }
  }
  return config;
});

// 僅將已知代碼對應到前端文案。後端的 detail、extra_data、原始回應都不顯示。
const MESSAGES = new Map<string, string>([
  ['auth:invalid_credentials', '請確認帳號和密碼後再試。'],
  ['auth:invalid_email_format', '請輸入有效的電子郵件地址。'],
  ['auth:password_mismatch', '兩次輸入的密碼不一致。'],
  ['auth:password_too_weak', '密碼強度不足，請避免常見密碼或個人資訊。'],
  ['auth:account_locked', '帳號已鎖定，請聯絡管理員。'],
  ['teaching_plan:not_family_writer', '請選擇你具有撰寫權限的家別。'],
  ['auth:incorrect_password', '密碼錯誤，請重新輸入。'],
  ['auth:email_not_registered', '此電子信箱尚未註冊。'],
  ['auth:email_already_exists', '此信箱已註冊，請直接登入。'],
  ['organization:duplicate_roster_email', '名單中有已加入本期的信箱，請改用編輯成員或重寄授權信。'],
  ['organization:invitation_unavailable', '授權連結已失效或已使用，請聯絡教案組長。'],
  ['organization:account_mismatch', '請輸入目前登入的帳號信箱，或先切換帳號。'],
  ['organization:resend_cooldown', '授權信正在寄送或剛寄出，請稍後再試。'],
  ['organization:invalid_workbook', '無法讀取通訊錄，請檢查 Excel 格式、家別分頁和姓名、信箱欄位。'],
  ['organization:term_not_manageable', '目前已切換期別或無管理權限，請先複製尚未儲存的內容。'],
  ['organization:term_changed', '目前已切換期別，請先複製尚未儲存的內容。'],
  ['review:already_submitted', '本家已送驗，請重新整理查看進度。'],
  ['review:term_readonly', '目前已切換期別，舊期資料唯讀。請先複製尚未儲存的內容。'],
  ['review:schedule_incomplete', '請先由教案組長完整設定全期四項驗收時程。'],
  ['review:submission_closed', '本輪送件已截止，已停止上傳、換檔和送件。'],
  ['review:review_closed', '本輪驗收已截止，請複製尚未儲存的內容。'],
  ['review:source_consumed', '已進入後續初驗輪或送總驗，來源結果不能再解鎖。'],
  ['review:not_family_parent', '只有該家家長可以執行此操作。'],
  ['review:plan_not_in_family', '名單含其他家別的教案，請重新整理。'],
  ['review:reason_required', '請填寫原因後再送出。'],
  ['review:decision_not_locked', '請先確認並鎖定本輪結果。'],
  ['teaching_plan:temp_file_not_found', '找不到待確認的暫存檔，請檢查是否已送出或重新選檔。'],
  ['teaching_plan:locked', '教案組已鎖定檔案上傳，目前只能修改文字資料。'],
  ['teaching_plan:in_review_pipeline', '教案已送驗，請到家內教案查看修改版。'],
  ['teaching_plan:archive_term_required', '請先填寫教案期別。'],
  ['teaching_plan:current_term_unavailable', '目前沒有開放的期別。'],
]);

function messageFor(code: string, status: number | undefined, path: string): string {
  const known = MESSAGES.get(code);
  if (known) return known;
  if (!status) return '無法連線，請檢查網路後再試。';
  if (status === 401) return '登入已失效，請重新登入。';
  if (status === 403) return '目前無法執行此操作，請確認登入身分與權限。';
  if (status === 404) return '找不到資料，請重新整理後再試。';
  if (status === 413) return '檔案過大，請縮小檔案後再試。';
  if (status === 429) return '操作過於頻繁，請稍後再試。';
  if (path.endsWith('/rubrics/import-preview')) return '無法解析企劃書，請確認文件可讀取文字，或改用人工編輯。';
  if (path.endsWith('/teaching-plan/extract')) return '無法解析教案，請確認 PDF 內容完整後重試。';
  if (status >= 500) return '系統暫時無法處理，請稍後再試。';
  if (code === 'review:invalid_state') return '目前流程不允許此操作，請確認資料完整並重新整理進度。';
  return '操作失敗，請確認填寫內容後再試。';
}

export class ApiError extends Error {
  constructor(public code: string, public status?: number, path = '') {
    super(messageFor(code, status, path));
  }
}

api.interceptors.response.use(
  response => {
    if (typeof response.data === 'string' && response.data.trim() && response.headers['content-type']?.includes('text/html')) {
      return Promise.reject(new ApiError('UNKNOWN', 502));
    }
    return response;
  },
  error => {
    const data = error?.response?.data;
    const errors = data?.errors?.errors ?? data?.errors;
    const first = Array.isArray(errors) ? errors[0] : Object.values(errors ?? {}).flat()[0];
    const code = typeof first?.error_code === 'string' ? first.error_code : 'UNKNOWN';
    return Promise.reject(new ApiError(code, error?.response?.status, error?.config?.url));
  }
);

// 版本 API
export const getVersion = async (): Promise<VersionResponse> => {
  const response = await api.get<VersionResponse>("/version");
  return response.data;
};
