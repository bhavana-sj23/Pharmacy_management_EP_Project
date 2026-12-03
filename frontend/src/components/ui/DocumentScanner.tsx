import React, { useRef, useState } from 'react';
import { Camera, Loader2, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { analyticsApi } from '../../services/api';

interface DocumentScannerProps {
  documentType: 'prescription' | 'bill';
  label?: string;
  onExtracted: (extracted: Record<string, any>, matchedCount: number) => void;
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(objectUrl);
        resolve({ base64: dataUrl, mimeType: 'image/jpeg' });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image file'));
    };
    img.src = objectUrl;
  });
}

export const DocumentScanner: React.FC<DocumentScannerProps> = ({
  documentType,
  label,
  onExtracted,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    setStatus(null);
    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      const res = await analyticsApi.scanDocument(documentType, base64, mimeType);
      onExtracted(res.extracted, res.matched_count);
      const count = Array.isArray(res.extracted?.items) ? res.extracted.items.length : 0;
      setStatus({
        type: 'success',
        text: `Auto-filled ${count} item(s) (${res.matched_count} matched to store catalog). Please review before saving.`,
      });
    } catch (err: any) {
      setStatus({
        type: 'error',
        text: err?.error?.message || err?.message || 'Could not scan image. Please try a clearer photo.',
      });
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-emerald-950 font-semibold">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {label ||
              (documentType === 'prescription'
                ? 'AI Prescription Photo Scanner'
                : 'AI Supplier Bill / Invoice Scanner')}
          </span>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          disabled={scanning}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {scanning ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Scanning Photo...</span>
            </>
          ) : (
            <>
              <Camera className="w-3.5 h-3.5" />
              <span>Snap / Upload Photo</span>
            </>
          )}
        </button>
      </div>

      {status && (
        <div
          className={`flex items-start gap-1.5 text-[11px] font-medium ${
            status.type === 'success' ? 'text-emerald-800' : 'text-rose-700'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
};
