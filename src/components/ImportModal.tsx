import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Upload,
  AlertCircle,
  X,
} from 'lucide-react';
import type { DayPlan, RouteStop } from '../data/routeData';
import {
  parsePastedText,
  parseUploadedFile,
  type ImportPreviewResult,
} from '../utils/importParsers';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stops: RouteStop[];
  dayPlans: DayPlan[];
  onApplyImport: (preview: ImportPreviewResult) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  stops,
  dayPlans,
  onApplyImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setPreview(null);
      setIsDragging(false);
      setIsReading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setIsReading(true);
    try {
      const parsed = await parseUploadedFile(file, stops, dayPlans);
      setPreview(parsed);
    } catch (err) {
      setPreview(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not read that file. Please upload a valid .xlsx, .csv, or .docx file.'
      );
    } finally {
      setIsReading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleParsePaste = () => {
    if (!pastedText.trim()) {
      setErrorMsg('Paste rows from Excel or detailed day notes from Word first.');
      return;
    }
    setErrorMsg(null);
    const parsed = parsePastedText(pastedText, stops, dayPlans);
    setPreview(parsed);
  };

  const handleApply = () => {
    if (!preview) return;
    onApplyImport(preview);
    onClose();
  };

  const dayCount = preview ? Object.keys(preview.dayDetails).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Import Excel or Word trip plan"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#C7BEAE] bg-[#FBF9F5] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D6CEBE] px-6 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#78716C]">
              Data Import · Client-Side Only
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Import Excel, CSV or Word Plan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="rounded-md p-2 text-[#57534E] transition-colors hover:bg-[#EFEAE0] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="border-b border-[#E5DEC9] bg-[#F5F1E6] px-6 py-3">
          <div className="inline-flex items-center gap-1 rounded-md bg-[#E7E0D1] p-0.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'file'}
              onClick={() => {
                setMode('file');
                setErrorMsg(null);
                setPreview(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'file' ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'paste'}
              onClick={() => {
                setMode('paste');
                setErrorMsg(null);
                setPreview(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'paste' ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste Rows / Text
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {mode === 'file' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#9A3412] bg-[#F5EDE8]'
                  : 'border-[#C7BEAE] bg-[#F6F2E9]/60 hover:border-[#9A3412]/60'
              }`}
            >
              <div className="flex items-center justify-center gap-3 text-[#78716C]">
                <FileSpreadsheet className="h-7 w-7 text-[#0F766E]" />
                <FileText className="h-7 w-7 text-[#1E3A8A]" />
              </div>
              <p className="mt-3 font-serif text-lg font-medium text-[#1C1917]">
                {isReading ? 'Reading your file...' : 'Drop your .xlsx, .csv, or .docx file here'}
              </p>
              <p className="mt-1 text-xs text-[#57534E]">
                Processed locally in your browser. Files never leave your device.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.docx,.txt,.md"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Choose Excel, CSV, or Word file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isReading}
                className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#292524] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                Choose File
              </button>
              <p className="mt-4 font-mono text-[10.5px] text-[#78716C]">
                Excel columns auto-detected: Day · Stop / Place · km · Elevation (m) · Mode · Stay · Notes
              </p>
            </div>
          )}

          {mode === 'paste' && (
            <div>
              <label
                htmlFor="paste-plan-textarea"
                className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#57534E]"
              >
                Paste Excel Rows or Word Trip Notes
              </label>
              <textarea
                id="paste-plan-textarea"
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={`Example Excel paste:\nDay\tStop\tkm\tElevation\tNotes\n2\tTanakpur\t24\t255\tRefuel before climb\n\nOr Word detailed plan:\nDay 2: Eastern Kumaon Climb\nStart: 6:00 AM\nStay: Kalamuni Lodge`}
                className="mt-2 w-full rounded-md border border-[#C7BEAE] bg-[#FBF9F5] p-3 font-mono text-xs leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleParsePaste}
                  className="rounded-md bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#292524] whitespace-nowrap shrink-0"
                >
                  Preview Import
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-[#E4B8AE] bg-[#FBF0ED] px-4 py-3 text-xs text-[#7C2D12]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Live Import Preview */}
          {preview && (
            <div className="mt-5 rounded-lg border border-[#D6CEBE] bg-[#F6F2E9] p-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#E2DAC9] pb-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-[#0F766E] shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-[#1C1917]">{preview.sourceName}</div>
                    <div className="font-mono text-[11px] text-[#57534E]">{preview.summary}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
                  Ready to merge
                </span>
              </div>

              {preview.warnings.length > 0 && (
                <div className="mt-3 rounded border border-[#E7D8B1] bg-[#FDF6E3] px-3 py-2 text-xs text-[#713F12]">
                  {preview.warnings.join(' ')}
                </div>
              )}

              {preview.stopUpdates.length > 0 && (
                <div className="mt-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
                    Map Stop Updates ({preview.stopUpdates.length})
                  </div>
                  <div className="mt-1.5 max-h-36 overflow-y-auto divide-y divide-[#E5DEC9] rounded border border-[#E2DAC9] bg-[#FBF9F5] px-3">
                    {preview.stopUpdates.map((u) => (
                      <div key={u.stopId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                        <span className="font-medium text-[#1C1917]">
                          Day {u.day} · {u.stopName}
                        </span>
                        <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                          {[
                            u.distanceFromPrevKm !== undefined ? `${u.distanceFromPrevKm} km` : '',
                            u.elevationM !== undefined ? `${u.elevationM} m` : '',
                            u.modeFromPrev ?? '',
                            u.note ? 'note updated' : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {dayCount > 0 && (
                <div className="mt-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
                    Detailed Day Plans ({dayCount})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#44403C]">
                    {Object.entries(preview.dayDetails)
                      .sort(([a], [b]) => Number(a) - Number(b))
                      .map(([day, info]) => (
                        <span key={day}>
                          <strong className="font-mono font-semibold text-[#1C1917]">D{day}:</strong>{' '}
                          {info.stay ? `${info.stay} · ` : ''}
                          {info.bullets.length} line{info.bullets.length === 1 ? '' : 's'}
                        </span>
                      ))}
                  </div>
                </div>
              )}

              {preview.generalSections.length > 0 && (
                <div className="mt-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
                    Additional Sections ({preview.generalSections.length})
                  </div>
                  <div className="mt-1 text-xs text-[#44403C]">
                    {preview.generalSections.map((s) => `${s.title} (${s.lines.length})`).join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#D6CEBE] bg-[#F6F2E9] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!preview}
            className="rounded-md bg-[#9A3412] px-5 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            Apply to Tour Atlas
          </button>
        </div>
      </div>
    </div>
  );
};
