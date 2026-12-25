'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHead } from '@/components/layout/PageHead';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_PRIMARY } from '@/lib/button-styles';
import { TABLE, TABLE_WRAP, TH, TD, TR } from '@/lib/table-styles';
import { fetchFamilies, fetchTerms, type FamilyRow, type TermRow } from '@/services/review';
import { bulkUpdatePlans, fetchManagedPlans, type ManagedPlan } from '@/services/workflow';
import { fetchTeachingPlanDetail, type TeachingPlanDetail } from '@/services/teaching-plan';
import { TeachingPlanDetailModal } from '@/features/teaching-plan/TeachingPlanDetailModal';

const CONTROL = 'rounded-lg border border-black-200 bg-white px-3 py-2 text-[15px]';
const CATEGORIES = ['自然', '社會', '綜合', '資訊', '藝文', '國語', '健教', '晨讀', '英文', '其他'];
export function ManagedPlans() {
  const [data, setData] = useState<{ rows: ManagedPlan[]; total: number; page: number; pages: number }>({ rows: [], total: 0, page: 1, pages: 1 });
  const [query, setQuery] = useState(''); const [term, setTerm] = useState(''); const [page, setPage] = useState(1);
  const [families, setFamilies] = useState<FamilyRow[]>([]); const [terms, setTerms] = useState<TermRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]); const [edit, setEdit] = useState(false);
  const [category, setCategory] = useState(''); const [family, setFamily] = useState(''); const [excellent, setExcellent] = useState('');
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [message, setMessage] = useState('');
  const [detail, setDetail] = useState<TeachingPlanDetail | null>(null);
  const reload = useCallback(async () => { setLoading(true); try { setData(await fetchManagedPlans(query, term, page)); setSelected([]); } catch (error) { setMessage(error instanceof Error ? error.message : '無法載入教案'); } finally { setLoading(false); } }, [query, term, page]);
  useEffect(() => { const timer = setTimeout(() => void reload(), 250); return () => clearTimeout(timer); }, [reload]);
  useEffect(() => { Promise.all([fetchFamilies(), fetchTerms()]).then(([items, periods]) => { setFamilies(items); setTerms(periods); }).catch(() => setMessage('無法載入家別與期別，請重新整理。')); }, []);
  const apply = async () => { setBusy(true); setMessage(''); try { const result = await bulkUpdatePlans({ plan_ids: selected, ...(category ? { category } : {}), ...(family ? { family_id: family } : {}), ...(excellent ? { is_excellent: excellent === 'yes' } : {}) }); setEdit(false); await reload(); setMessage(`已更新 ${result.updated} 份教案。${result.family_skipped.length ? `其中 ${result.family_skipped.length} 份已送件，保留原家別。` : ''}`); } catch (error) { setMessage(error instanceof Error ? error.message : '更新失敗'); } finally { setBusy(false); } };
  return <section><PageHead title="教案管理" subtitle="管理本期與歷史教案；已送件的家別與驗收狀態由流程保護。" />
    <div className="mb-4 flex gap-3"><input className={`${CONTROL} flex-1`} placeholder="搜尋教案名稱／撰寫者" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} /><select className={CONTROL} value={term} onChange={event => { setTerm(event.target.value); setPage(1); }}><option value="">所有期別</option>{terms.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div>
    {message && <p role="status" className="mb-4 rounded-lg bg-primary-100 p-3 text-[15px]">{message}</p>}
    <div className="mb-3 flex items-center justify-between text-[15px]"><span>共 {data.total} 份・本頁已選 {selected.length} 份</span><button className={BTN_PRIMARY} disabled={!selected.length || loading} onClick={() => { setCategory(''); setFamily(''); setExcellent(''); setEdit(true); }}>批量編輯</button></div>
    <div className={TABLE_WRAP}><table className={TABLE}><thead><tr><th className={TH}><input type="checkbox" aria-label="選取本頁全部教案" checked={!!data.rows.length && selected.length === data.rows.length} onChange={event => setSelected(event.target.checked ? data.rows.map(item => item.id) : [])} /></th>{['教案名稱', '撰寫者', '期別／家別', '類別', '狀態', '優良'].map(label => <th key={label} className={TH}>{label}</th>)}</tr></thead><tbody>
      {data.rows.map(row => <tr key={row.id} className={TR}><td className={TD}><input type="checkbox" aria-label={`選取 ${row.tp_name}`} checked={selected.includes(row.id)} onChange={event => setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} /></td><td className={TD}><button className="text-left font-bold text-primary-900" onClick={async () => { try { setDetail(await fetchTeachingPlanDetail(row.id)); } catch { setMessage('無法開啟教案'); } }}>{row.tp_name}</button></td><td className={TD}>{row.writer_names.join('、')}</td><td className={TD}>{row.term}／{row.family}{row.family_locked && <p className="text-[12px] text-black-500">家別已鎖定</p>}</td><td className={TD}>{row.category}</td><td className={TD}>{row.status}</td><td className={TD}>{row.is_excellent ? '★ 優良' : '—'}</td></tr>)}
      {!data.rows.length && <tr><td colSpan={7} className={`${TD} text-center`}>{loading ? '載入中…' : '沒有符合條件的教案。'}</td></tr>}
    </tbody></table></div>
    <div className="mt-5 flex justify-center gap-4"><button className={BTN} disabled={loading || data.page <= 1} onClick={() => setPage(data.page - 1)}>上一頁</button><span className="self-center">第 {data.page}／{data.pages} 頁</span><button className={BTN} disabled={loading || data.page >= data.pages} onClick={() => setPage(data.page + 1)}>下一頁</button></div>
    <Dialog open={edit} onClose={() => setEdit(false)} title={`批量編輯 ${selected.length} 份教案`} busy={busy} footer={<><button className={BTN} disabled={busy} onClick={() => setEdit(false)}>取消</button><button className={BTN_PRIMARY} disabled={busy || (!category && !family && !excellent)} onClick={apply}>{busy ? '儲存中…' : '確認儲存'}</button></>}>
      <p className="mb-5 text-black-500">空白欄位保留原值。已送件的教案會略過家別變更；驗收結果不能在這裡修改。</p>
      <div className="grid gap-4"><label>類別 <select className={`${CONTROL} ml-3`} value={category} onChange={event => setCategory(event.target.value)}><option value="">不變更</option>{CATEGORIES.map(item => <option key={item}>{item}</option>)}</select></label><label>家別 <select className={`${CONTROL} ml-3`} value={family} onChange={event => setFamily(event.target.value)}><option value="">不變更</option>{families.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>優良標記 <select className={`${CONTROL} ml-3`} value={excellent} onChange={event => setExcellent(event.target.value)}><option value="">不變更</option><option value="yes">優良教案</option><option value="no">取消優良標記</option></select></label></div>
      {message && <p role="alert" className="mt-3 text-status-alert">{message}</p>}
    </Dialog><TeachingPlanDetailModal open={!!detail} plan={detail} onClose={() => setDetail(null)} />
  </section>;
}
