'use client';
import { Plus, X } from 'lucide-react';
import type { FamilyRow } from '@/services/review';
import type { RolePair } from '@/services/members';

export const ROLE_OPTIONS = [{ value: 'parent', label: '家長' }, { value: 'writer', label: '撰寫者' }, { value: 'reviewer', label: '驗收者' }, { value: 'leader', label: '教案組長' }];
export const MEMBER_INPUT = 'w-full min-w-0 rounded-lg border border-black-200 bg-white px-3 py-2 text-[14px] text-black-900 outline-none focus:border-primary-900 disabled:bg-black-100';

export function RolePairEditor({ value, onChange, families, disabled = false }: { value: RolePair[]; onChange: (pairs: RolePair[]) => void; families: FamilyRow[]; disabled?: boolean }) {
  return <fieldset className="space-y-2">
    <legend className="mb-2 flex w-full items-center justify-between text-[14px] font-semibold">
      本期角色
      <button type="button" disabled={disabled} onClick={() => onChange([...value, { family_id: '', role: '' }])} className="inline-flex items-center gap-1 text-[12px] font-medium text-primary-900 hover:underline disabled:opacity-50"><Plus size={14} aria-hidden />新增角色</button>
    </legend>
    {value.map((pair, index) => <div key={index} className="flex items-center gap-2">
      <select aria-label={'角色 '+(index+1)} className={MEMBER_INPUT} value={pair.role} disabled={disabled}
        onChange={event => {
          const role=event.target.value;
          onChange(value.map((item,i)=>i===index?{role,family_id:role==='leader'?null:item.family_id??''}:item));
        }}>
        <option value="">選擇角色</option>
        {ROLE_OPTIONS.map(role=><option key={role.value} value={role.value}>{role.label}</option>)}
      </select>
      <select aria-label={'角色 '+(index+1)+' 的家別'} className={MEMBER_INPUT} value={pair.family_id??''}
        disabled={disabled || !pair.role || pair.role==='leader'}
        onChange={event=>onChange(value.map((item,i)=>i===index?{...item,family_id:event.target.value}:item))}>
        {pair.role==='leader'?<option value="">團本</option>:<>
          <option value="">選擇家別</option>
          {families.map(family=><option key={family.id} value={family.id}>{family.name}</option>)}
        </>}
      </select>
      {value.length > 1 && <button type="button" disabled={disabled} aria-label={`移除角色 ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="shrink-0 rounded p-1 text-black-500 hover:bg-black-100"><X size={15} /></button>}
    </div>)}
  </fieldset>;
}
