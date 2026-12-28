# AGENTS.md

給 coding agent 的專案指南（人類請看 `README.md`）。
產品規格在 repo 外：`../Docs/`（先讀 `2_v15之後的更新.md`，規則查 `1_規格_v15.md`）；動到 /review、/admin 相關頁面前必讀。

## 專案概觀

Tutoref 前端 —— 台大山服的教案檢索平台。使用者可搜尋、上傳、收藏、管理教案 PDF。

- **框架**：Next.js（App Router）+ TypeScript + Tailwind CSS
- **後端**：獨立 repo `tutoref_backend`（Django + django-ninja-extra），透過 `NEXT_PUBLIC_API_BASE_URL` 指定位址，API 掛在 `/api/v2/`
- **部署**：Vercel（`main` 分支自動部署）
- **UI 語言**：繁體中文（使用者可見字串一律 zh-TW）

## 目錄結構

```
src/
├── app/            # App Router 路由（頁面盡量薄，邏輯放 features/）
│   ├── page.tsx            # 教案檢索（未查詢：熱門分類 + Start Here；有查詢：結果表格）
│   ├── package/            # 學習資源
│   ├── announcement/       # 訊息公告（＋ 公告撰寫器，?compose=1&round=…）
│   ├── plans/mine/         # 已上傳教案
│   ├── plans/likes/        # 已收藏教案
│   ├── plans/[id]/edit/    # 教案編輯
│   ├── upload/             # 上傳流程
│   ├── account/            # 設定（基本資訊、管理帳號開期、教案組長設定時程）
│   ├── review/             # 教案驗收：family/（家內教案）、tasks/（我的驗收任務＋工作區 [jobId]）
│   └── admin/              # review/（本期驗收管理）、members/、plans/、rubric/
├── features/       # 依領域劃分的功能模組（元件 + hooks + helpers 就近放）
│   ├── auth/               # 登入/註冊、useAuth
│   ├── search/             # 搜尋篩選與結果（results/ 子模組）
│   ├── manage/             # 已上傳教案清單快取（cache.ts）
│   ├── teaching-plan/      # 教案編輯器、AllPlansTable、詳情 modal、OwnedPlanModal
│   ├── upload/             # 上傳 dropzone 與流程 hook
│   ├── announcement/       # 公告撰寫器、模板、驗收時程 timeline
│   ├── account/            # 設定頁卡片與姓名編輯 hook
│   ├── review-shared/      # useTermContext、StatusChip、LockBanner、RoundTabs、TermPageHead…
│   ├── review-family/      # 家內教案
│   ├── review-author/      # 我的驗收任務 → 我的教案（回饋處理、總驗修改版上傳）
│   ├── review-tasks/       # 我的驗收任務 → 待驗收教案、驗收工作區表單
│   ├── admin/              # review-manage/（驗收管理各分頁）、assignments/、results/、members/、rubric/…
│   └── package/            # 教材包
├── components/
│   ├── layout/             # AppShell、Sidebar、UserMenu、nav-config、PageHead、Footer
│   └── ui/                 # Dialog、Drawer、Card、SegmentedTabs、Tab、toast…
├── lib/            # api client、constants、session-cache、issues 排序、table-styles、button-styles
├── services/       # 後端 API 呼叫封裝（auth、teaching-plan、review）
├── hooks/          # 共用 React hooks（use-toast 等）
└── types/          # 共用 TypeScript 型別
```

路徑別名：`@/*` → `./src/*`。

## 版面與導覽

- **全站殼層**：`components/layout/AppShell.tsx`（左側浮動側欄，底部帳號向右展開選單 + Footer）。
  登入、忘記密碼、重設密碼頁不套側欄（`ClientLayoutWrapper.tsx` 的 `BARE_PREFIXES`）。
- **側欄項目一律寫在 `components/layout/nav-config.ts`**：分組、連結、作用中判斷、顯示條件都在這裡；
  顯示條件只看 `useTermContext().capabilities`（後端算好，前端只做 `includes()`），只是藏入口，真正的擋在後端。
  「教案驗收」分組需 `review.access`（本期有效家長 / 撰寫者 / 驗收者 / 教案組長）；「團本管理」分組需 `organization.manage`（管理帳號或本期有效教案組長）。分組內各項仍需原本的操作能力。
- **現行路由**（舊網址由 `next.config.ts` 的 `redirects()` 轉址）：

  | 側欄 | 路由 | 顯示條件 |
  | --- | --- | --- |
  | 教案檢索 / 學習資源 | `/`、`/package` | 所有人 |
  | 訊息公告 | `/announcement` | 已登入；`announcement.publish` 才有「新增公告」 |
  | 已歸檔教案 / 已收藏教案 | `/plans/mine`、`/plans/likes` | 已登入（`/manage` 轉址到 `/plans/mine`） |
  | 家內教案 | `/review/family` | `family.submit` |
  | 我的驗收任務 | `/review/tasks` | `plan.author` 或 `review.submit`（`/review/my-plans` 轉址到這裡） |
  | 本期驗收管理 | `/admin/review?tab=schedule\|rubric\|initial\|final&view=submissions\|assignments\|results` | `review.manage` |
  | 成員管理 / 教案管理 / 驗收標準 | `/admin/members`、`/admin/plans`、`/admin/rubric` | `admin.enter` / `rubric.manage` |
  | 設定（使用者選單） | `/account` | 已登入 |

- **頁面標題**：一般頁用 `components/layout/PageHead`；驗收區用 `features/review-shared/TermPageHead`（自動帶期別）。
  帳號選單已移到側欄底部，PageHead 右側供頁面操作使用，不要自己另寫標題列。
- **狀態放網址**：分頁、輪次（`?round=`）、檢視（`?view=`）都放 query，方便互相貼連結。

- **設定頁 `/account`**：所有登入帳號都有基本資訊（名稱可編輯、信箱唯讀）；開期需管理帳號的 `term.start`，後端推算下一期，確認畫面顯示正式標準與未完成驗收提醒。完整輸入「新的一期我來啦！」才能開期。新期只沿用正式標準，成員與時程重新設定。教案組長可用 `schedule.manage` 編輯四項截止時間。成功後停留設定頁；成員設定與授權由成員管理接續操作。此輪以桌面版為開發及驗收範圍。

- **教案檢索桌面版**：搜尋結果依序為家別、期數、類別、教案名稱、撰寫者、查看、收藏；預設期數由新到舊，保留其他排序。名稱下的灰色標籤僅顯示 API 已回傳的 `hashtags`；現有 dev 以文字 LLM 生成，VLM 讀圖、重跑與補標留待使用者確認。搜尋失敗須顯示重試，不得當成查無結果。

- **成員管理 `/admin/members`**：僅 `organization.manage`。使用 `services/members.ts` 的 roster API；一人可有跨家的多組角色。教案組長固定為團本（family_id 為 null），其餘角色須選實際家別。個別新增與五家 Excel 匯入都先建立「未認領」名單，確認後排授權信；寄出或既有系統帳號都不代表啟用。`/claim-invitation` 需有效郵件連結、登入及再次輸入目前帳號信箱，成功後 reload context。預覽只讀五個指定分頁；家長→家長、舊生／新生→撰寫者、老骨頭→驗收者，其他職務待指定。預覽不能寄信或授權。

## 常用指令

```bash
npm install          # 或 pnpm install（兩種 lockfile 都有維護）
npm run dev          # 開發伺服器（turbopack）
npm run build        # 產線建置——改動後的必要驗證
npx tsc --noEmit     # 型別檢查——改動後的必要驗證
npm run lint         # ESLint
```

環境變數放 `.env.local`（不進 git）；至少需要 `NEXT_PUBLIC_API_BASE_URL`。

## 慣例與注意事項

- **邏輯放 features/**：頁面元件保持薄，狀態與流程抽成 feature 內的 hook（參考 `features/review-family/useFamilyReview.ts`、`features/announcement/useAnnouncementComposer.ts`）。大元件拆成子模組（參考 `features/search/results/`）。
- **sessionStorage 快取**：已上傳教案清單快取的鍵值與同步邏輯集中在 `src/features/manage/cache.ts`（清單頁讀寫，編輯頁與上傳流程存檔後呼叫 `updateMineCacheAfterEdit`），底層讀寫在 `src/lib/session-cache.ts`。不要在頁面內另寫 sessionStorage 存取；驗收資料一律不進 sessionStorage。
- **API 呼叫**：一律帶 cookie（session 認證）。優先用 `src/services/` 的封裝或 `src/lib/api.ts`，不要在元件裡直接 `fetch`。錯誤用 `error.code` 分支（interceptor 已把後端 `errors[0].error_code` 轉好），不解析訊息文字。
- **驗收資料流**：每個 feature 一個 hook，回傳 `{ data, loading, error, reload, ...mutations }`；**mutation 成功後一律 `reload()`，不手動 patch local state**（一次狀態轉移會連動多張表，前端算不準）。送件與公告發布要帶 `Idempotency-Key`（`crypto.randomUUID()`，存在 ref，重試沿用同一把），請求進行中按鈕 disable。
- **權限**：前端只用 `capabilities.includes()` 決定顯示，不自己推導角色；真正的擋在後端。
- **不新增依賴**（包含 React Query）；真的需要時在 PR 單獨說明。
- **樣式**：Tailwind utility class，字體 `Noto Sans TC`，色票只用 `globals.css` 的 token（`primary-*` / `secondary-*` / `black-*` / `category-*`；狀態色用 `status-*` 語意別名），不要寫死 hex 或用 Tailwind 內建色（`blue-50` 等）。
- **共用 UI**：狀態徽章一律 `StatusChip`（`idle` 未送出／待分配、`active` 進行中／待處理、`done` 已完成／通過、`alert` 補驗／未通過／缺附件、`locked` 已鎖定）；表格用 `lib/table-styles.ts`、按鈕用 `lib/button-styles.ts` 的 class 常數；彈窗用 `components/ui/Dialog`（疊兩層時 Esc 只關最上層）、側邊抽屜用 `Drawer`；批量動作列用 `BulkActionBar`（`variant="inline"` 放在表格上方）。
- **驗證門檻**：`tsc --noEmit` 與 `next build` 都必須通過才能 commit。刪檔後 `tsc` 若報 `.next/types/...` 找不到模組，是舊的建置產物，跑一次 `next build` 就會消失。
- **Vercel 附註**：非 Vercel 專案成員的 commit 不會產生 preview 部署（check 會紅），與程式碼品質無關。

## Commit / PR

- Commit 訊息用 conventional commits（`feat:`、`fix:`、`refactor:`……），現有歷史為準。
- Tutoref 里程碑分支開自 `dev/mvp-review-tp-workflow`，PR 目標亦同。

## Tutoref 里程碑固定開發流程

1. 在 /workspace 確認工作目錄、README.md、前後端 AGENTS.md、各 repo 分支、commit 與未提交修改。缺少指定目錄就停止。唯讀比對 tutoref_design/main 與遠端，必要時在暫存目錄讀取最新版本，不修改設計 repo 或 master prototype。
2. 從對應的 docs/examples 交付包與 prototype/master/ACCEPTANCE.md 開始，核對 docs/features、相依規格及 master 畫面。依已確認規則開發，保留已合併的 Milestone 1 行為，列出 Baseline、Open 與衝突。
3. 以最新 dev/mvp-review-tp-workflow 盤點差異。先 fetch 檢查兩邊是否包含最新 dev，回報落後與衝突，不自行改寫歷史。
4. 列出優先順序、影響範圍、風險及分段提交計畫。保留使用者修改，僅依授權切分支、merge、rebase、commit、push、開 PR 或部署。
5. 對齊 API、權限、資料表、回填及復原方式。保留 PostgreSQL、Elasticsearch、附件和帳號，套用 migration 前備份與檢查計畫，禁止初始化或清除 Volume。
6. 後端先實作並執行工程檢查。pytest 使用獨立測試資料庫、MEDIA_ROOT、記憶體郵件與隔離的外部服務，不操作真實資料。
7. 前端依 API 與 master 實作，依序通過 tsc --noEmit、next build。
8. 開發交付使用 /workspace/environment/env.sh 和 start.sh。確認現有程序指向正確工作樹，必要時只重啟本專案的前後端，驗證 localhost:3000 和 8004，回報版本與限制。測試案例走查及 UIUX 驗收另行交接，不發布含私人資料的快照。
