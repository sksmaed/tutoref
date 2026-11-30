'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AllPlansTable, Row } from '@/features/teaching-plan/AllPlansTable';
import { OwnedPlanModal } from '@/features/teaching-plan/OwnedPlanModal';
import { PageHead } from '@/components/layout/PageHead';
import { LockBanner } from '@/features/review-shared/LockBanner';
import { BTN_PRIMARY } from '@/lib/button-styles';
import { DeleteTeachPlanModal } from '@/features/teaching-plan/DeleteTeachPlanModal';
import { fetchMyTeachingPlans, TeachingPlanDetail } from '@/services/teaching-plan';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { popFlash, Flash } from '@/lib/flash';
import { Toast } from '@/components/ui/toast';
import { readSessionJson, writeSessionJson } from '@/lib/session-cache';
import { MINE_PLANS_CACHE_KEY, MINE_TABLE_UI_CACHE_KEY } from '@/features/manage/cache';

const mapMyPlanToRow = (plan: TeachingPlanDetail): Row => ({
  id: plan.id,
  family: plan.team ?? '',
  issue: `${plan.academic_year ?? ''}${plan.semester_period ?? ''}`,
  category: plan.category ?? '',
  title: plan.tp_name ?? '',
  author: plan.writer_name ?? '',
  good: plan.is_excellent,
  liked: false,
  grade: plan.grade ?? '',
  duration: typeof plan.duration === 'number' ? plan.duration : undefined,
  viewCount: typeof plan.view_count === 'number' ? plan.view_count : undefined,
  createdAt: plan.created_at ? Date.parse(plan.created_at) : undefined,
  hashtags: Array.isArray(plan.hashtags) ? plan.hashtags : [],
  editingStatus: plan.editing_status,
  visibilityStatus: plan.visibility_status,
  hasSheet: !!plan.sheet_pdf,
  hasSlides: !!plan.slide_pdf,
  updatedAt: plan.updated_at,
  inReview: isInReviewPipeline(plan),
});

/**
 * 有沒有進過驗收流程。後端有給 in_review_pipeline 就用它；
 * 沒給時用 editing_status 推斷——歷屆教案被回填成 locked，那是「已通過」，不算。
 */
function isInReviewPipeline(plan: TeachingPlanDetail): boolean {
  if (typeof plan.in_review_pipeline === 'boolean') return plan.in_review_pipeline;
  return !!plan.editing_status && !['draft', 'locked'].includes(plan.editing_status);
}

export default function MineAllPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const { toast } = useToast();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [flashToast, setFlashToast] = useState<Flash | null>(null);
  const [flashOpen, setFlashOpen] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);

  useEffect(() => {
    const flash = popFlash();
    if (flash) {
      setFlashToast(flash);
      setFlashOpen(true);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    // 快取先行：先顯示上次的清單，再背景更新
    const cachedRows = readSessionJson<Row[]>(MINE_PLANS_CACHE_KEY);
    if (Array.isArray(cachedRows) && cachedRows.length > 0) {
      setRows(cachedRows.filter(row => row.visibilityStatus === 'public'));
    }

    (async () => {
      try {
        const plans = await fetchMyTeachingPlans();
        if (!mounted) return;
        const mappedRows = plans.filter(plan => plan.visibility_status === 'public').map(mapMyPlanToRow);
        setRows(mappedRows);
        writeSessionJson(MINE_PLANS_CACHE_KEY, mappedRows);
      } catch (error) {
        if (mounted && (!cachedRows || cachedRows.length === 0)) {
          toast({
            title: '❌ 無法取得我的教案',
            description: error instanceof Error ? error.message : '請稍後再試。',
            variant: 'destructive',
          });
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [toast]);

  const handleEdit = (row: Row) => {
    if (!row?.id) {
      toast({
        title: '❌ 找不到教案',
        description: '無法取得教案 ID，請重新整理後再試。',
        variant: 'destructive',
      });
      return;
    }
    router.push(`/plans/${row.id}/edit`);
  };

  const handleDelete = async (row: Row): Promise<void> => {
    if (!row?.id) {
      toast({
        title: '❌ 找不到教案',
        description: '無法取得教案 ID，請重新整理後再試。',
        variant: 'destructive',
      });
      return;
    }
    setSelected(null);
    setDeleteTarget(row);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) {
      toast({
        title: '❌ 找不到教案',
        description: '無法取得教案 ID，請重新整理後再試。',
        variant: 'destructive',
      });
      setDeleteModalOpen(false);
      return;
    }

    setIsDeleting(true);
    try {
      await api.delete(`/teaching-plan/detail/${deleteTarget.id}`);
      setRows((prev) => {
        const nextRows = prev.filter((item) => item.id !== deleteTarget.id);
        writeSessionJson(MINE_PLANS_CACHE_KEY, nextRows);
        return nextRows;
      });
      toast({
        title: '✅ 已刪除教案',
        description: '教案已成功移除。',
      });
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (error: unknown) {
      toast({
        title: '❌ 刪除失敗',
        description: error instanceof Error ? error.message : '請稍後再試。',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setDeleteModalOpen(false);
    setDeleteTarget(null);
  };

  const anyInReview = rows.some((row) => row.inReview);

  return (
    <>
      <PageHead
        title="已歸檔教案"
        subtitle="已完成驗收並公開，或由過去期別上傳的教案。本期尚在驗收的教案請至家內教案查看。"
        actions={
          <button type="button" className={BTN_PRIMARY} onClick={() => router.push('/upload')}>
            ＋ 上傳教案
          </button>
        }
      />
      {anyInReview && (
        <LockBanner
          className="mb-4"
          title="部分教案已進入本期驗收流程"
          description="這些教案無法在這裡編輯或刪除；回饋處理與總驗修改版請到「我的驗收任務」。"
        />
      )}
      <AllPlansTable
        rowsInput={rows}
        mode="mine"
        uiStateStorageKey={MINE_TABLE_UI_CACHE_KEY}
        onView={setSelected}
      />
      <OwnedPlanModal
        row={selected}
        onClose={() => setSelected(null)}
        onEdit={handleEdit}
        onDelete={(row) => void handleDelete(row)}
      />
      <DeleteTeachPlanModal
        open={deleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        planTitle={deleteTarget?.title}
        confirming={isDeleting}
      />
      <Toast
        open={flashOpen && !!flashToast}
        type={flashToast?.type}
        title={flashToast?.title ?? ''}
        message={flashToast?.message}
        timeout={flashToast?.timeout ?? 5000}
        onClose={() => setFlashOpen(false)}
      />
    </>
  );
}
