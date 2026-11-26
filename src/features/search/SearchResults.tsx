'use client';
import { TeachingPlanDetailModal } from '@/features/teaching-plan/TeachingPlanDetailModal';
import { useSearchResults } from './results/useSearchResults';
import ResultsToolbar from './results/ResultsToolbar';
import ResultsTable from './results/ResultsTable';
import ResultsCards from './results/ResultsCards';
import ResultsPagination from './results/ResultsPagination';
import type { Filters, IssueSortValue } from './results/types';

/**
 * 檢索結果區（容器）：狀態集中在 useSearchResults，
 * 視圖拆分為 Toolbar / Table（桌機）/ Cards（手機）/ Pagination。
 */
export default function SearchResults({
  query,
  filters,
  trigger,
  initialSort = 'issue_desc',
  initialOnlyGood = false,
}: {
  query: string;
  filters: Filters;
  trigger: number;
  initialSort?: IssueSortValue;
  initialOnlyGood?: boolean;
}) {
  const {
    sort,
    setSort,
    onlyGood,
    setOnlyGood,
    searching,
    searchError,
    retrySearch,
    page,
    setPage,
    total,
    displayTotalPages,
    pageRows,
    detailModalOpen,
    detailPlanId,
    detailPlan,
    detailSummary,
    detailLiked,
    detailLoading,
    favoritePendingId,
    toggleLike,
    handleView,
    handleCloseDetailModal,
    handleModalFavoriteToggle,
  } = useSearchResults({ query, filters, trigger, initialSort, initialOnlyGood });

  return (
    <>
      <section className="mt-12 w-full" aria-label="檢索結果">
        <ResultsToolbar
          searching={searching}
          total={total}
          onlyGood={onlyGood}
          onOnlyGoodToggle={() => setOnlyGood((v) => !v)}
          sort={sort}
          onSortChange={setSort}
        />

        {searchError ? <div role="alert" className="mt-5 flex items-center justify-center gap-4 rounded-lg bg-white px-5 py-10 text-[14px] text-black-700">
          {searchError}<button type="button" onClick={retrySearch} className="cursor-pointer rounded-lg border border-primary-900 px-3 py-2 text-primary-900 hover:bg-primary-100">重試</button>
        </div> : <>
        <ResultsTable
          searching={searching}
          pageRows={pageRows}
          detailLoading={detailLoading}
          detailPlanId={detailPlanId}
          favoritePendingId={favoritePendingId}
          onView={handleView}
          onToggleLike={toggleLike}
        />

        <ResultsCards
          searching={searching}
          pageRows={pageRows}
          detailLoading={detailLoading}
          detailPlanId={detailPlanId}
          favoritePendingId={favoritePendingId}
          onView={handleView}
          onToggleLike={toggleLike}
        />

        <ResultsPagination
          page={page}
          setPage={setPage}
          setPageDirect={setPage}
          total={total}
          displayTotalPages={displayTotalPages}
        />
        </>}
      </section>

      <TeachingPlanDetailModal
        open={detailModalOpen}
        loading={detailLoading}
        plan={detailPlan && detailPlan.id === detailPlanId ? detailPlan : null}
        summary={detailSummary}
        liked={detailLiked}
        favoriteLoading={favoritePendingId === detailPlanId}
        onClose={handleCloseDetailModal}
        onToggleFavorite={handleModalFavoriteToggle}
      />
    </>
  );
}
