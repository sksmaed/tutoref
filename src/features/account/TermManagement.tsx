'use client';

import { Zap } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY, BTN_SM } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TD, TH, TR } from '@/lib/table-styles';
import { TERM_CONFIRMATION, useTermManagement } from './useTermManagement';

export function TermManagement({ enabled, reloadContext }: { enabled: boolean; reloadContext: () => Promise<void> }) {
  const state = useTermManagement(enabled, reloadContext);
  if (!enabled) return null;

  const currentYear = new Date().getFullYear() % 100;
  const knownYears = state.terms.map((term) => Number(term.academic_year)).filter((year) => Number.isInteger(year) && year >= 0 && year <= 99);
  const firstYear = Math.max(0, Math.min(currentYear - 5, ...knownYears));
  const lastYear = Math.min(99, Math.max(currentYear, ...knownYears) + 5);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => String(firstYear + index).padStart(2, '0'));
  const outlineButton = `${BTN} border-primary-900 text-primary-900`;
  const termCell = `${TD} border-black-200 text-center`;

  return (
    <section aria-labelledby="term-management-title" className="mt-12 font-['Noto_Sans_TC']">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 id="term-management-title" className="text-[16px] font-bold text-black-700">期別管理</h2>
        <button type="button" onClick={state.begin} className={`${BTN_PRIMARY} ${BTN_SM} shadow-sm`}>
          <Zap size={16} strokeWidth={1.8} aria-hidden />開始新的一期
        </button>
      </div>

      {state.loadError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-5 text-[14px] text-status-alert">
          {state.loadError}<button type="button" className={BTN} onClick={() => void state.load()}>重新載入</button>
        </div>
      ) : (
        <div className={TABLE_WRAP} aria-busy={state.loading}>
          <table className={`${TABLE} table-fixed`}>
            <caption className="sr-only">各期教案與團員統計</caption>
            <thead><tr>
              {['期別', '教案數', '團員人數'].map((label) => <th key={label} scope="col" style={{ textAlign: 'center' }} className={`${TH} border-r border-black-200 last:border-r-0`}>{label}</th>)}
            </tr></thead>
            <tbody>
              {state.loading && !state.terms.length ? <tr><td colSpan={3} className={`${termCell} text-black-500`}>載入中…</td></tr> :
                !state.terms.length ? <tr><td colSpan={3} className={`${termCell} text-black-500`}>尚無期別資料</td></tr> :
                state.terms.map((term) => (
                  <tr key={term.id} className={TR}>
                    <td className={`${termCell} border-r`}>
                      <span className="inline-flex flex-wrap items-center justify-center gap-2">
                        {term.label}
                        {term.is_active && <span className="rounded border border-primary-900 px-2 py-0.5 text-[12px] text-primary-900">本期</span>}
                      </span>
                    </td>
                    <td className={`${termCell} border-r tabular-nums`}>{term.plan_count}</td>
                    <td className={`${termCell} tabular-nums`}>{term.member_count}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={state.open} onClose={state.close} title="開始新的一期" variant="compact" busy={state.submitting}
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={state.close} disabled={state.submitting} className={outlineButton}>取消</button>
          <button type="submit" form="start-term-form" disabled={!state.valid || state.submitting}
            className={`${BTN_PRIMARY} disabled:border-black-200 disabled:bg-black-200 disabled:opacity-100`}>
            {state.submitting ? '送出中…' : '送出'}
          </button>
        </div>}>
        <form id="start-term-form" onSubmit={(event) => { event.preventDefault(); void state.submit(); }} className="space-y-5 font-['Noto_Sans_TC'] text-[14px]">
          <fieldset disabled={state.submitting}>
            <legend className="mb-2 font-bold text-black-900">期別</legend>
            <div className="grid grid-cols-[1.15fr_1fr] gap-2">
              <label className="min-w-0">
                <span className="sr-only">年份</span>
                <select aria-label="年份" value={state.year} onChange={(event) => state.setYear(event.target.value)} required
                  className={`h-9 w-full rounded-lg border border-black-200 bg-white px-3 outline-none focus:border-primary-900 focus:ring-1 focus:ring-primary-900 ${state.year ? 'text-black-900' : 'text-black-500'}`}>
                  <option value="" disabled>年份</option>
                  {years.map((year) => <option value={year} key={year}>{year}</option>)}
                </select>
              </label>
              <div role="group" aria-label="季別" className="grid grid-cols-2 rounded-lg bg-black-100">
                {(['冬', '夏'] as const).map((period) => <button key={period} type="button" aria-pressed={state.period === period}
                  onClick={() => state.setPeriod(period)}
                  className={`h-9 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-900 ${state.period === period ? 'bg-primary-900 font-medium text-white' : 'text-black-700'}`}>{period}</button>)}
              </div>
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-2 block font-bold text-black-900">再次確認</span>
            <input value={state.confirmation} disabled={state.submitting} onChange={(event) => state.setConfirmation(event.target.value)}
              autoComplete="off" placeholder={`請輸入「${TERM_CONFIRMATION}」`} aria-describedby={state.submitError ? 'start-term-error' : undefined}
              className="h-9 w-full rounded-lg border border-black-200 px-3 text-black-900 outline-none placeholder:text-black-500 focus:border-primary-900 focus:ring-1 focus:ring-primary-900" />
          </label>
          {state.submitError && <p id="start-term-error" role="alert" className="text-[13px] text-status-alert">{state.submitError}</p>}
        </form>
      </Dialog>

      <Dialog open={!!state.created} onClose={state.dismissSuccess} title="新的一期開始囉！" variant="compact"
        footer={<div className="flex justify-center"><button type="button" className={`${BTN_PRIMARY} min-w-40 py-3`} onClick={state.dismissSuccess}>我知道了</button></div>}>
        <p className="text-center font-['Noto_Sans_TC'] text-[15px] font-medium leading-6 text-black-900">
          接下來請至「成員管理」設定角色權限、<br className="hidden sm:block" />寄出授權信給本期團員。
        </p>
      </Dialog>
    </section>
  );
}
