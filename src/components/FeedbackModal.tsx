import React from 'react';
import { FeedbackType } from '../types/taskris';

interface FeedbackModalProps {
  taskName: string | null;
  onSubmit: (type: FeedbackType) => void;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  taskName,
  onSubmit,
  onClose,
}) => {
  if (!taskName) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[460px] bg-white rounded-t-3xl p-5 pb-7 space-y-4 shadow-xl animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />

        <div className="text-center">
          <h3 className="text-sm font-bold text-slate-900">Phản hồi tiến độ công việc</h3>
          <p className="text-xs text-slate-500 mt-1">{taskName}</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onSubmit('exact')}
            className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200 flex items-center justify-between transition-colors"
          >
            <span>Xong đúng giờ</span>
            <span className="text-[11px] opacity-80">Giữ nguyên C</span>
          </button>

          <button
            type="button"
            onClick={() => onSubmit('early')}
            className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold text-xs border border-blue-200 flex items-center justify-between transition-colors"
          >
            <span>Xong sớm (Đẩy lịch lên)</span>
            <span className="text-[11px] opacity-80">C × 0.9</span>
          </button>

          <button
            type="button"
            onClick={() => onSubmit('late')}
            className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-xs border border-amber-200 flex items-center justify-between transition-colors"
          >
            <span>Chưa xong (Cần thêm 30p)</span>
            <span className="text-[11px] opacity-80">C × 1.25 & Dồn lịch</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2 text-xs text-slate-500 hover:text-slate-800 font-semibold"
        >
          Đóng
        </button>
      </div>
    </div>
  );
};
