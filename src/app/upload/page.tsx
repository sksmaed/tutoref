'use client'

import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Dialog } from '@/components/ui/Dialog';
import { BTN, BTN_DANGER } from '@/lib/button-styles';
import { Modal } from '@/components/ui/Modal';
import TeachingPlanEditor from '@/features/teaching-plan/TeachingPlanEditor';
import TeachingPlanPreview from '@/features/teaching-plan/TeachingPlanPreview';
import UploadDropzone from '@/features/upload/UploadDropzone';
import { useUploadFlow } from '@/features/upload/useUploadFlow';

/**
 * 上傳教案頁（薄路由層）：流程狀態集中在 useUploadFlow，
 * 三個階段（選檔 / 預覽 / 編輯）依狀態切換。
 */
const UploadPage = () => {
  const {
    discardOpen,
    discardError,
    setDiscardOpen,
    discardUpload,
    isUploading,
    uploadedFile,
    showPreview,
    showEditor,
    isValid,
    showCancelConfirm,
    showErrorModal,
    setShowErrorModal,
    isReplacingSheet,
    isEditingExisting,
    handleSheetReupload,
    uploadMode,
    fileLocked,
    currentTerm,
    currentTermLoading,
    currentTermError,
    currentPlan,
    completion,
    finishUpload,
    showSlideUpload,
    editorRef,
    handleFileUpload,
    handleSubmit,
    handleEditorSave,
    handleValidationChange,
    handleEditorCancel,
    handleConfirmCancel,
    handleContinueEditing,
    handlePreviewEdit,
    handleSlideFileSelect,
    handlePreviewConfirm,
  } = useUploadFlow();

  return (
    <div className="w-full h-full bg-black-100 flex flex-col items-center pt-8 sm:pt-[clamp(12px,5dvh,60px)] px-4 sm:px-0">
      <h1 className="text-[28px] sm:text-[32px] leading-normal font-bold text-black-900 mb-5">
        {isReplacingSheet ? '重新上傳教案紙' : isEditingExisting ? '編輯教案' : '上傳教案'}
      </h1>

      {currentTermError && <p role="alert" className="mb-4 text-status-alert">無法確認本期期別，請重新整理後再試。</p>}
      {!isReplacingSheet && !currentTermLoading && !currentTermError && uploadMode && (
        <div className="mb-6 rounded-full bg-primary-100 px-5 py-2 text-sm font-semibold text-primary-900">
          {uploadMode === 'current'
            ? `本期教案${currentTerm ? `・${currentTerm.label}` : ''}`
            : '歸檔過去教案・上傳後公開檢索'}
        </div>
      )}
      {isEditingExisting && fileLocked && <p className="mb-5 text-[15px] text-black-700">教案組已鎖定檔案上傳，文字資訊仍可修改。</p>}

      {!showPreview && !showEditor ? (
        <UploadDropzone
          uploadedFile={uploadedFile}
          isUploading={isUploading}
          onFileUpload={handleFileUpload}
          onSubmit={handleSubmit}
          submitLabel="開始解析"
          uploadingLabel={isReplacingSheet ? '正在處理教案紙...' : '正在上傳教案...'}
        />
      ) : showPreview ? (
        /* 預覽表格 */
        <>
          {!isEditingExisting && !isReplacingSheet && <p className="mb-4 text-[15px] text-black-700">確認後放入：{uploadMode === 'current' ? `家內教案（${currentPlan?.team ?? ''}家）` : '已歸檔教案'}</p>}
          {currentPlan && (
            <TeachingPlanPreview
              plan={currentPlan}
            />
          )}

          {/* 預覽頁按鈕 */}
          <div className="w-full flex justify-center gap-2.5 mt-10">
            <Button
              variant="small"
              onClick={handlePreviewEdit}
              disabled={isUploading}
              className="text-base leading-normal bg-white border border-primary-900 text-primary-900"
            >
              編輯內容
            </Button>
            <Button
              variant="small"
              onClick={handlePreviewConfirm}
              disabled={isUploading || currentTermLoading || !!currentTermError}
              className="text-base leading-normal bg-primary-900 text-white font-bold"
            >
              {isReplacingSheet ? '確認替換' : isEditingExisting ? '完成編輯' : '確認上傳'}
            </Button>
          </div>
        </>
      ) : (
        /* 編輯表格 */
        <>
          <p className="text-base sm:text-xl leading-normal text-black-900 text-center mb-8">
            以下資訊為系統自動辨識檔案內容產生，供大家在檢索結果中預覽，現在你可以修改內容囉！
          </p>
          {currentPlan && (
            <TeachingPlanEditor
              ref={editorRef}
              plan={currentPlan}
              onSave={handleEditorSave}
              onCancel={handleEditorCancel}
              onValidationChange={handleValidationChange}
              onSlideFileSelect={handleSlideFileSelect}
              showSlideUpload={showSlideUpload}
              lockOrganization={!!currentPlan.id}
              onSheetReupload={handleSheetReupload}
            />
          )}

          {/* 編輯頁按鈕 */}
          <div className="w-full flex justify-center gap-2.5 mt-10">
            <Button
              variant="small"
              onClick={handleEditorCancel}
              className="text-base leading-normal bg-white border border-primary-900 text-primary-900"
            >
              取消編輯
            </Button>
            <Button
              variant="small"
              onClick={() => editorRef.current?.save()}
              disabled={!isValid || isUploading}
              className={`text-base leading-normal font-bold ${
                isValid && !isUploading
                  ? 'bg-primary-900 text-white'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              編輯完成
            </Button>
          </div>
        </>
      )}

      {uploadedFile && !isEditingExisting && !completion && (
        <button type="button" disabled={isUploading} className={`${BTN_DANGER} mt-4`} onClick={() => setDiscardOpen(true)}>放棄上傳</button>
      )}
      <Dialog open={discardOpen} size="sm" title="確定放棄上傳？" busy={isUploading}
        onClose={() => setDiscardOpen(false)}
        footer={<>
          <button className={BTN} disabled={isUploading} onClick={() => setDiscardOpen(false)}>繼續上傳</button>
          <button className={BTN_DANGER} disabled={isUploading} onClick={() => void discardUpload()}>{isUploading ? '清除中…' : '確認放棄'}</button>
        </>}>
        <p>這次的暫存檔與修改將會清除。原有教案會保留。</p>
        {discardError && <p role="alert" className="mt-3 text-status-alert">{discardError}</p>}
      </Dialog>

      {/* 取消編輯確認對話框 */}
      <ConfirmModal
        open={showCancelConfirm}
        title="你確定要取消編輯嗎？"
        description="剛剛所做之變更將不會被保存。"
        cancelText="取消編輯"
        confirmText="繼續編輯"
        onClose={handleContinueEditing}
        onCancel={handleConfirmCancel}
        onConfirm={handleContinueEditing}
      />

      {/* 檔案格式錯誤 Modal */}
      <Modal
        open={showErrorModal}
        description="所選檔案格式不符，請重新上傳！"
        confirmText="我知道了"
        onClose={() => setShowErrorModal(false)}
      />

      <Modal open={!!completion} description={completion?.message ?? ''} confirmText="我知道了" onClose={finishUpload} />
    </div>
  );
};

export default UploadPage;
