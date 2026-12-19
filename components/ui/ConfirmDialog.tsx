'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sf-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F16]/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.22)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[rgba(244,244,237,0.12)]">
          <h2 id="sf-confirm-title" className="text-sm font-bold text-[#F4F4ED]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1.5 rounded-[7.2px] text-[#B4B8A5] hover:text-[#F4F4ED] hover:bg-[#3A402E] cursor-pointer transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-xs text-[#DDE1D2] leading-relaxed">{description}</p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" size="sm" onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button
              variant={destructive ? 'danger' : 'primary'}
              size="sm"
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
