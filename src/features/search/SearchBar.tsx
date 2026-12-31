'use client';

import { useRef } from 'react';
import { Search, X } from 'lucide-react';

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  canSearch: boolean;
  onSearch: () => void;
  onClear?: () => void;
  onFilterClick?: () => void;
  hasFilters?: boolean;
};

export default function SearchBar({ query, onQueryChange, canSearch, onSearch, onClear, onFilterClick }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="w-full" aria-label="搜尋列">
      <div className="flex h-[52px] w-full items-center rounded-xl bg-white px-4 shadow-[0_4px_16px_rgba(0,0,0,0.08)] focus-within:ring-1 focus-within:ring-primary-300" role="search" aria-label="教案檢索">
        <button type="button" onClick={onSearch} disabled={!canSearch} aria-label="搜尋"
          className="mr-3 inline-flex h-8 w-6 shrink-0 items-center justify-center text-primary-900 outline-none enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-900 disabled:text-black-200">
          <Search size={22} strokeWidth={1.8} aria-hidden />
        </button>
        <input ref={input} value={query} onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing && canSearch) {
              event.preventDefault(); onSearch();
            }
          }}
          type="text" aria-label="教案關鍵字或撰寫者姓名" placeholder="輸入教案關鍵字 / 撰寫者姓名"
          className="mr-3 min-w-0 flex-1 font-['Noto_Sans_TC'] text-[15px] leading-[150%] text-black-900 outline-none placeholder:text-black-500" />
        <button type="button" aria-label="清除搜尋關鍵字" disabled={!query}
          onClick={() => { if (onClear) onClear(); else onQueryChange(''); input.current?.focus(); }}
          className="hidden h-8 w-6 shrink-0 items-center justify-center text-primary-900 outline-none enabled:cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-900 disabled:text-black-200 lg:inline-flex">
          <X size={20} strokeWidth={1.8} aria-hidden />
        </button>
        <button type="button" onClick={onFilterClick} className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center lg:hidden" aria-label="篩選條件">
          <img src="/icons/filter.svg" alt="" width={20} height={20} />
        </button>
      </div>
    </div>
  );
}
