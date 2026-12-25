import { useRef, useState } from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { BTN_PRIMARY } from '@/lib/button-styles';

type Props = {
  file: File | null;
  busy: boolean;
  onChange: (file: File | null) => void;
  onParse: () => void;
};

export function ProposalUpload({ file, busy, onChange, onParse }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  function choose(files: FileList | null) {
    if (busy || !files?.length) return;
    const next = files[0];
    const invalid = files.length !== 1 || !/\.(pdf|docx)$/i.test(next.name)
      || next.size === 0 || next.size > 20 * 1024 * 1024;
    onChange(invalid ? null : next);
    setError(invalid ? '請選擇一份非空白、大小不超過 20 MB 的 PDF 或 DOCX 檔案。' : '');
  }

  return <section aria-label="上傳企劃書" className="space-y-4">
    <input type="file" hidden ref={input} accept=".pdf,.docx" disabled={busy}
      onChange={event => { choose(event.target.files); event.target.value = ''; }} />
    <button type="button" disabled={busy} onClick={() => input.current?.click()}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); }}
      className={`flex w-full cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed bg-primary-100 px-6 py-7 text-[14px] hover:border-primary-900 focus-visible:outline-primary-900 disabled:cursor-wait ${dragging ? 'border-primary-900' : 'border-primary-300'}`}>
      <UploadCloud aria-hidden size={30} className="text-primary-900" />
      <span className="text-[16px] font-semibold">{file ? '拖曳新檔案到這裡替換' : '拖曳企劃書到這裡'}</span>
      <span className="text-black-700">PDF 或 DOCX，單一檔案上限 20 MB</span>
      <span className="mt-2 rounded-lg border border-primary-900 bg-white px-4 py-2 font-semibold text-primary-900">{file ? '重新選擇檔案' : '選擇企劃書'}</span>
    </button>
    {error && <p role="alert" className="text-sm text-status-alert">{error}</p>}
    {file && <div className="flex items-center gap-3 rounded-lg border border-black-200 px-4 py-3 text-sm">
      <FileText aria-hidden size={20} className="shrink-0 text-primary-900" />
      <span role="status" className="flex-1 break-all">{file.name}（{Math.ceil(file.size / 1024)} KB）</span>
      <button type="button" disabled={busy} onClick={() => onChange(null)} aria-label="移除企劃書" className="p-1"><X size={18} /></button>
    </div>}
    <div className="flex items-center justify-between gap-4">
      <p className="text-sm text-black-700">解析後請核對條文與文件出處，再帶入草稿。系統不會自動採用。</p>
      <button type="button" className={BTN_PRIMARY} disabled={busy || !file} onClick={onParse}>{busy ? '解析中…' : '解析企劃書'}</button>
    </div>
  </section>;
}
