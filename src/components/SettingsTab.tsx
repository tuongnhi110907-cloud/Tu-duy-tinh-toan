import React from 'react';
import { RotateCcw } from 'lucide-react';
import { AppState, WeeklyEvent } from '../types/taskris';
import { WeeklyTab } from './WeeklyTab';

interface SettingsTabProps {
  state: AppState;
  onResetC: () => void;
  onChangeDebtLimit: (limit: number) => void;
  onToggleGate: () => void;
  onToggleSound: () => void;
  onSaveWeeklyEvent: (event: Omit<WeeklyEvent, 'id'>, editId?: string) => void;
  onToggleWeeklyEnabled: (id: string) => void;
  onDeleteWeeklyEvent: (id: string) => void;
  onAddEmergencyEvent: (name: string, start: number, end: number, location: string) => void;
  onResetDemoData: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  state,
  onResetC,
  onChangeDebtLimit,
  onToggleGate,
  onToggleSound,
  onSaveWeeklyEvent,
  onToggleWeeklyEnabled,
  onDeleteWeeklyEvent,
  onAddEmergencyEvent,
  onResetDemoData,
}) => {
  return (
    <div className="space-y-4">
      {/* Tham số hệ thống */}
      <section className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-1">
        <h2 className="text-sm font-bold text-slate-900 mb-2">Tham số lập lịch</h2>

        <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
          <div>
            <span className="text-xs font-medium text-slate-700 block">
              Hệ số hiệu chỉnh cá nhân (C)
            </span>
            <span className="text-[11px] text-slate-400">
              Tự điều chỉnh dựa trên tốc độ làm việc thực tế
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-blue-600 tabular-nums">
              {state.C.toFixed(2)}
            </span>
            <button
              type="button"
              onClick={onResetC}
              className="min-h-[36px] px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
            >
              Reset 1.0
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between py-2.5 border-b border-slate-100 gap-2">
          <span className="text-xs font-medium text-slate-700">Ngưỡng cảnh báo quá tải</span>
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {[90, 120, 150].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onChangeDebtLimit(val)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                  state.debtLimit === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {val}p
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
          <div>
            <span className="text-xs font-medium text-slate-700 block">
              Energy-Gate buổi tối
            </span>
            <span className="text-[11px] text-slate-400">
              Hạn chế xếp việc nặng sau 21:00
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleGate}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              state.energyGateEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-100 border-slate-200 text-slate-500'
            }`}
          >
            {state.energyGateEnabled ? 'Bật (21:00)' : 'Tắt'}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2.5">
          <span className="text-xs font-medium text-slate-700">Âm thanh phản hồi</span>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              state.soundEnabled
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-slate-100 border-slate-200 text-slate-500'
            }`}
          >
            {state.soundEnabled ? 'Đang bật' : 'Đã tắt'}
          </button>
        </div>
      </section>

      {/* Lịch cố định hằng tuần được tích hợp trực tiếp trong Thiết lập */}
      <WeeklyTab
        state={state}
        onSaveWeeklyEvent={onSaveWeeklyEvent}
        onToggleWeeklyEnabled={onToggleWeeklyEnabled}
        onDeleteWeeklyEvent={onDeleteWeeklyEvent}
        onAddEmergencyEvent={onAddEmergencyEvent}
      />

      {/* Khôi phục dữ liệu mẫu */}
      <section className="bg-white p-4 rounded-2xl border border-slate-200/90 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-900">Đặt lại dữ liệu mặc định</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Khôi phục danh sách công việc và lịch tuần mẫu ban đầu
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemoData}
          className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Khôi phục</span>
        </button>
      </section>
    </div>
  );
};
