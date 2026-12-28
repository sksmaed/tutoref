'use client';

import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TERM_CONFIRMATION, useTermManagement } from './useTermManagement';

export function TermManagement({ enabled, reloadContext }: { enabled: boolean; reloadContext: () => Promise<void> }) {
  const state = useTermManagement(enabled, reloadContext);
  if (!enabled) return null;
  const term = state.current;
  return (
    <section aria-labelledby="term-title" className="mt-10 space-y-4">
      <h2 id="term-title" className="font-semibold text-black-700">期別管理</h2>
      {state.created && <p role="status" className="rounded-lg bg-status-done-bg p-4 text-status-done">
        已建立並切換至 {state.created.label}，本期成員與時程請重新設定。
      </p>}
      {state.loadError ? <p role="alert">{state.loadError} <button className={BTN} onClick={()=>void state.load()}>重新載入</button></p> :
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-5">
          <p>{term ? '目前期別　'+term.label : state.loading ? '載入中…' : '目前沒有進行中的期別'}</p>
          <button className={BTN_PRIMARY} disabled={!term || term.is_readonly || state.loading} onClick={state.begin}>開始新的一期</button>
        </div>}
      {term && <Dialog open={state.open} title="開始新的一期" onClose={state.close} busy={state.submitting}
        footer={<><button className={BTN} disabled={state.submitting} onClick={state.close}>取消</button>
          <button className={BTN_PRIMARY} disabled={!state.valid || state.submitting} onClick={()=>void state.submit()}>建立並切換到 {term.next_label}</button></>}>
        <div className="space-y-4 leading-7">
          <p className="rounded-lg bg-primary-100 p-4 text-center text-xl font-semibold">{term.label} → {term.next_label}</p>
          <p>全站立即切換。舊期資料保留，停止修改並暫不顯示。成員需重新新增或匯入，時程需重新設定。</p>
          <ul>{(['initial','final'] as const).map(kind=><li key={kind}>{kind==='initial'?'初驗':'總驗'}標準　{term.standards.includes(kind)?'沿用本期正式版，建立新版 v1':'本期尚無正式版，開期後需另行設定'}</li>)}</ul>
          {term.pending && <p className="rounded-lg bg-status-alert-bg p-3 text-status-alert">本期仍有未完成驗收，仍可開期。</p>}
          <p>無法自行復原。開錯期須請後台工程師處理。</p>
          {term.exists ? <p role="alert">下一期已存在，請聯絡後台工程師，不能跳過它建立其他期別。</p> :
            <label className="block">請輸入「{TERM_CONFIRMATION}」以確認
              <input className="mt-2 block w-full rounded-lg border border-black-200 px-3 py-2" autoComplete="off"
                disabled={state.submitting} value={state.confirmation} onChange={e=>state.setConfirmation(e.target.value)} />
            </label>}
          {state.submitError && <p role="alert" className="text-status-alert">{state.submitError}</p>}
        </div>
      </Dialog>}
    </section>
  );
}
