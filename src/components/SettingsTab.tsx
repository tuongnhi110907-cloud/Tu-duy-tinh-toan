import React, { useState } from 'react';
import { Mail, RotateCcw } from 'lucide-react';
import { sendTestEmail } from '../services/api';
import { AppState, WeeklyEvent } from '../types/taskris';
import { WeeklyTab } from './WeeklyTab';

interface SettingsTabProps {
  state: AppState;
  onResetC: () => void;
  onChangeDebtLimit: (limit: number) => void;
  onToggleGate: () => void;
  onToggleSound: () => void;
  onToggleEmail: () => void;
  onChangeEmail: (email: string) => void;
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
  onToggleEmail,
  onChangeEmail,
  onSaveWeeklyEvent,
  onToggleWeeklyEnabled,
  onDeleteWeeklyEvent,
  onAddEmergencyEvent,
  onResetDemoData,
}) => {
  const [testStatus, setTestStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(state.notifyEmail);

  const handleTestEmail = async () => {
    setTesting(true);
    setTestStatus(null);
    try {
      await sendTestEmail(state.notifyEmail);
      setTestStatus({ ok: true, msg: 'Đã gửi. Kiểm tra hộp thư (cả mục Spam).' });
    } catch (err) {
      setTestStatus({ ok: false, msg: (err as Error).message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-4">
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

      {/* Nhắc nhở qua Gmail */}
      <section className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Nhắc nhở qua email</h2>
              <p className="text-[11px] text-slate-400">Gửi mail khi việc đã qua 3/4 thời gian</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleEmail}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
              state.emailRemindersEnabled
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-slate-100 border-slate-200 text-slate-500'
            }`}
          >
            {state.emailRemindersEnabled ? 'Đang bật' : 'Đã tắt'}
          </button>
        </div>

        <div className="space-y-2">
          <label htmlFor="notify-email" className="text-xs font-medium text-slate-700">
            Email nhận nhắc nhở
          </label>
          <div className="flex gap-2">
            <input
              id="notify-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={state.notifyEmail}
              onChange={(e) => {
                onChangeEmail(e.target.value.trim());
                setTestStatus(null);
              }}
              placeholder="ten@gmail.com"
              className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={handleTestEmail}
              disabled={!emailValid || testing}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 disabled:opacity-50"
            >
              {testing ? 'Đang gửi…' : 'Gửi thử'}
            </button>
          </div>
          {testStatus && (
            <p className={`text-[11px] ${testStatus.ok ? 'text-emerald-700' : 'text-red-600'}`}>
              {testStatus.msg}
            </p>
          )}
        </div>
      </section>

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

      {/* Lịch cố định hằng tuần */}
      <div className="lg:col-span-7">
        <WeeklyTab
          state={state}
          onSaveWeeklyEvent={onSaveWeeklyEvent}
          onToggleWeeklyEnabled={onToggleWeeklyEnabled}
          onDeleteWeeklyEvent={onDeleteWeeklyEvent}
          onAddEmergencyEvent={onAddEmergencyEvent}
        />
      </div>
    </div>
  );
};
