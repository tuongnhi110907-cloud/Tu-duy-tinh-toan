import React from 'react';
import { Hourglass } from 'lucide-react';
import { DueSoon as DeadlineInfo } from '../types/taskris';

interface DeadlineModalProps {
  info: DeadlineInfo | null;
  onExtend: (minutes: number) => void;
  onOnTime: () => void;
}

export const DeadlineModal: React.FC<DeadlineModalProps> = ({ info, onExtend, onOnTime }) => {
  if (!info) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Công việc sắp hết giờ"
    >
      <div className="w-full sm:max-w-[460px] bg-white rounded-t-3xl p-5 pb-7 space-y-4 shadow-xl animate-sheet-up">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />

        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
            <Hourglass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">Sắp hết giờ</h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              “{info.name}” ({info.start}–{info.end}) đã qua 3/4 thời gian, còn khoảng{' '}
              <span className="font-semibold tabular-nums">{info.minutesLeft} phút</span>. Bạn muốn
              gia hạn hay hoàn thành đúng giờ?
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onExtend(15)}
            className="min-h-[48px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-xs border border-amber-200 transition-colors"
          >
            Gia hạn 15 phút
          </button>
          <button
            type="button"
            onClick={() => onExtend(30)}
            className="min-h-[48px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-xs border border-amber-200 transition-colors"
          >
            Gia hạn 30 phút
          </button>
        </div>

        <button
          type="button"
          onClick={onOnTime}
          className="w-full min-h-[48px] rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200 transition-colors"
        >
          Tôi sẽ xong đúng giờ
        </button>
      </div>
    </div>
  );
};
