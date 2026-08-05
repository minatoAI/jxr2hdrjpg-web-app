import { useFileStore } from '@/stores/useFileStore';
import { useConversion } from '@/hooks/useConversion';
import { useFileInput } from '@/hooks/useFileInput';
import { Header } from '@/components/Header';
import { OutputDirBar } from '@/components/OutputDirBar';
import { FileDropZone } from '@/components/FileDropZone';
import { FileListView } from '@/components/FileListView';
import { ThumbnailView } from '@/components/ThumbnailView';
import { ControlBar } from '@/components/ControlBar';
import { ProgressBar } from '@/components/ProgressBar';
import { ConversionOverlay } from '@/components/ConversionOverlay';

export function App() {
  const entries = useFileStore((s) => s.entries);
  const isConverting = useFileStore((s) => s.isConverting);
  const viewMode = useFileStore((s) => s.viewMode);

  const { startConversion, cancelConversion, initError } = useConversion();
  const {
    fileInputRef,
    folderInputRef,
    openFileDialog,
    handleFileChange,
    handleFolderChange,
  } = useFileInput();

  // ── Status text ──────────────────────────────────────
  const doneCount = entries.filter((e) => e.status === 'done').length;
  const errorCount = entries.filter((e) => e.status === 'error').length;
  const totalCount = entries.length;

  let statusText = '';
  if (isConverting) {
    statusText = `Converting ${totalCount} file(s)...`;
  } else if (doneCount === totalCount && totalCount > 0) {
    statusText = `All ${totalCount} file(s) converted successfully.`;
  } else if (doneCount > 0 || errorCount > 0) {
    statusText = `Done: ${doneCount} ok, ${errorCount} failed.`;
  }

  // ── Progress ─────────────────────────────────────────
  const finishedCount = doneCount + errorCount;
  const progressValue =
    entries.length > 0 ? (finishedCount / entries.length) * 100 : 0;

  // ── Render ───────────────────────────────────────────
  return (
    <div className="app">
      <div className="app-content">
        <Header />

        {initError && (
          <div className="init-error-banner" role="alert">
            ⚠ WASM 初始化失败：{initError}。请检查网络后重新添加文件重试。
          </div>
        )}

        <OutputDirBar
          onAddFolder={() => folderInputRef.current?.click()}
        />

        <FileDropZone onOpenFiles={openFileDialog}>
          {viewMode === 'list' ? <FileListView /> : <ThumbnailView />}
        </FileDropZone>
      </div>

      <div className="bottom-dock">
        <ControlBar
          onConvert={startConversion}
          onCancel={cancelConversion}
          statusText={statusText}
        />

        <ProgressBar value={progressValue} active={isConverting} />
      </div>

      {isConverting && (
        <ConversionOverlay entries={entries} onCancel={cancelConversion} />
      )}

      {/* Hidden file/folder inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jxr,.wdp"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is not in TS types
        webkitdirectory=""
        multiple
        style={{ display: 'none' }}
        onChange={handleFolderChange}
      />
    </div>
  );
}
