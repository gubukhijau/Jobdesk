import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Hapus Data',
  cancelLabel = 'Batal',
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C2623]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl border border-[#EAE2D8] shadow-xl max-w-md w-full p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-3">
            {danger && (
              <div className="w-10 h-10 rounded-full bg-[#FCEAEA] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#992C2C]" />
              </div>
            )}
            <h3 className="font-display text-lg font-semibold text-[#2C2623]">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="p-1.5 rounded-lg text-[#70645D] hover:bg-[#F7F2EC] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[#70645D] leading-relaxed mb-6">{description}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2.5 text-sm font-medium rounded-xl border border-[#E6DDD3] text-[#2C2623] hover:bg-[#F7F2EC] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2.5 text-sm font-medium rounded-xl text-white transition-colors cursor-pointer disabled:opacity-50 ${
              danger ? 'bg-[#B44343] hover:bg-[#963333]' : 'bg-[#B97D7E] hover:bg-[#9B6163]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
