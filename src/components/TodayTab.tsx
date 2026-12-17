import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, RotateCcw, Sparkles } from 'lucide-react';
import { AppState, Weekday } from '../types/taskris';
import {
  ScheduleResult,
  formatShortDateTime,
  getRollingWeekdays,
  getWeekdayLabel,
  minsToTime,
} from '../utils/helpers';

interface TodayTabProps {
  state: AppState;
  schedule: ScheduleResult;
  todayWeekday: Weekday;
  onSelectDay: (day: Weekday) => void;
  onToggleRealTime: () => void;
  onSetSimTime: (time: string) => void;
  onToggleCancelFixed: (eventId: string) => void;
  onOpenFeedback: (taskId: string) => void;
  onGoToSummary: () => void;
  onGoToSettings: () => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  state,
  schedule,
  todayWeekday,
  onSelectDay,
  onToggleRealTime,
  onSetSimTime,
  onToggleCancelFixed,
  onOpenFeedback,
  onGoToSummary,
  onGoToSettings,
}) => {
  const { fixedForDay, scheduledTimeline, pendingTasks, totalDeferredMins } = schedule;
  const overdueTask = pendingTasks.find((t) => t.overdue);
  const cancelledFixed = fixedForDay.filter((f) => f.cancelled);
  const isOverloaded = totalDeferredMins > state.debtLimit;

  let bannerStyle = 'bg-emerald-50 border-emerald-200 text-emerald-900';
  let iconStyle = 'bg-emerald-100 text-emerald-700';
  let bannerTitle = 'Lịch trình ổn định';
  let bannerDesc = state.useRealTime
    ? `Hiện tại ${state.simTime} (giờ thực tế) — Hệ thống đã tối ưu các khe trống trong ngày.`
    : `Đang giả lập ${state.simTime} — Hệ thống đã tối ưu các khe trống trong ngày.`;
  let BannerIcon = CheckCircle2;

  if (isOverloaded) {
    bannerStyle = 'bg-red-50 border-red-200 text-red-900';
    iconStyle = 'bg-red-100 text-red-700';
    bannerTitle = 'Cảnh báo quá tải';
    bannerDesc = `Nợ dời sang ngày mai đạt ${totalDeferredMins} phút (vượt ${state.debtLimit} phút). Hãy sang mục Công việc để hủy bớt việc ít quan trọng.`;
    BannerIcon = AlertTriangle;
  } else if (overdueTask) {
    bannerStyle = 'bg-red-50 border-red-200 text-red-900';
    iconStyle = 'bg-red-100 text-red-700';
    bannerTitle = 'Cảnh báo quá hạn';
    bannerDesc = `Có việc quá hạn: ${overdueTask.name} (ưu tiên xử lý ngay).`;
    BannerIcon = AlertTriangle;
  } else if (state.simTime === '22:00') {
    bannerStyle = 'bg-blue-50 border-blue-200 text-blue-950';
    iconStyle = 'bg-blue-100 text-blue-700';
    bannerTitle = 'Tổng kết cuối ngày (22:00)';
    bannerDesc = 'Đã đến giờ tổng kết ngày. Chạm để xem hiệu suất và kế hoạch ngày mai.';
    BannerIcon = Sparkles;
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-4">
        {/* Thanh đồng hồ thực tế / giả lập giờ & chọn ngày trong tuần */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium min-w-0">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {state.useRealTime ? (
              <div className="flex items-center gap-1.5 text-slate-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>Giờ thực tế</span>
                <span className="font-bold text-slate-900 tabular-nums">{state.simTime}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-amber-700">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>Giả lập giờ</span>
                <span className="font-bold tabular-nums">{state.simTime}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleRealTime}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
              state.useRealTime
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
            }`}
          >
            {state.useRealTime ? 'Bật giả lập' : 'Tắt giả lập'}
          </button>
        </div>

        {!state.useRealTime && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 font-medium">Mốc thử nhanh</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                {(['10:45', '21:30', '22:00'] as const).map((time) => {
                  const active = state.simTime === time;
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => onSetSimTime(time)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-time" className="text-xs text-slate-600 font-medium">
                Hoặc chọn giờ bất kỳ
              </label>
              <input
                id="sim-time"
                type="time"
                value={state.simTime}
                onChange={(e) => e.target.value && onSetSimTime(e.target.value)}
                className="min-h-[36px] px-2 rounded-lg border border-slate-200 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* Bộ chọn ngày trong tuần (bắt đầu từ 2 ngày trước hôm nay) */}
        <div className="grid grid-cols-7 gap-1 pt-1 border-t border-slate-100">
          {getRollingWeekdays().map((d) => {
            const isSelected = state.selectedDay === d.value;
            const isToday = d.value === todayWeekday;
            return (
              <button
                key={d.dateStr}
                type="button"
                onClick={() => onSelectDay(d.value)}
                className={`min-h-[46px] py-1 rounded-xl text-xs font-semibold flex flex-col items-center justify-center transition-colors ${
                  isSelected
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{d.short}</span>
                <span
                  className={`text-[9px] leading-none mt-0.5 tabular-nums ${
                    isSelected
                      ? 'text-blue-100'
                      : isToday
                        ? 'text-blue-600 font-bold'
                        : 'text-slate-400'
                  }`}
                >
                  {isToday ? 'Hôm nay' : d.shortDate}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Banner thông báo */}
      <div
        onClick={state.simTime === '22:00' && !isOverloaded && !overdueTask ? onGoToSummary : undefined}
        className={`p-3.5 rounded-2xl border flex items-start gap-3 transition-colors ${bannerStyle} ${
          state.simTime === '22:00' && !isOverloaded && !overdueTask ? 'cursor-pointer' : ''
        }`}
      >
        <div className={`p-2 rounded-xl shrink-0 ${iconStyle}`}>
          <BannerIcon className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">{bannerTitle}</span>
            <span className="text-xs font-semibold tabular-nums opacity-75">{state.simTime}</span>
          </div>
          <p className="text-xs mt-1 leading-relaxed opacity-90">{bannerDesc}</p>
        </div>
      </div>

      </div>

      {/* Thời gian biểu */}
      <div className="lg:col-span-7">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Thời gian biểu · {getWeekdayLabel(state.selectedDay)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 py-1 px-1"
          >
            Sửa lịch tuần
          </button>
        </div>

        {scheduledTimeline.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">Chưa có lịch trình nào</p>
            <p className="text-xs text-slate-500">
              Bạn có thể thêm việc mới ở tab Công việc hoặc cài đặt lịch cố định hằng tuần ở tab Lịch tuần.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {scheduledTimeline.map((item) => {
              if (item.type === 'fixed') {
                return (
                  <div
                    key={`fixed-${item.id}`}
                    className="p-3.5 rounded-2xl bg-slate-100 border border-slate-200/90 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-500 tabular-nums">
                        {minsToTime(item.start)} – {minsToTime(item.end)} · Cố định
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {item.name}
                      </div>
                      {item.location && (
                        <div className="text-xs text-slate-500 mt-0.5 truncate">{item.location}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleCancelFixed(item.id)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200 text-xs font-semibold shrink-0 transition-colors"
                    >
                      Nghỉ buổi này
                    </button>
                  </div>
                );
              }

              const isOverdue = item.overdue;
              return (
                <div
                  key={`task-${item.id}`}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    isOverdue
                      ? 'bg-red-50/70 border-red-200'
                      : 'bg-white border-slate-200/90'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-semibold tabular-nums ${
                        isOverdue ? 'text-red-600' : 'text-slate-500'
                      }`}
                    >
                      {minsToTime(item.scheduledStart ?? 0)} – {minsToTime(item.scheduledEnd ?? 0)} ·{' '}
                      {item.realD} phút
                    </div>
                    {isOverdue && (
                      <div className="text-[11px] font-bold text-red-600 mt-0.5">Quá hạn</div>
                    )}
                    <div className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                      {item.name}
                    </div>
                    {(item.startAt || item.dueAt) && (
                      <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        {item.startAt && <span>Bắt đầu: {formatShortDateTime(item.startAt)}</span>}
                        {item.dueAt && (
                          <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
                            Hạn: {formatShortDateTime(item.dueAt)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFeedback(item.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    Xong
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Các buổi cố định đã báo nghỉ hôm nay */}
        {cancelledFixed.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs font-semibold text-slate-500">Đã nghỉ buổi hôm nay</p>
            {cancelledFixed.map((ev) => (
              <div
                key={`cancelled-${ev.id}`}
                className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400 line-through truncate">
                    {ev.name}
                  </p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {minsToTime(ev.start)} – {minsToTime(ev.end)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCancelFixed(ev.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
