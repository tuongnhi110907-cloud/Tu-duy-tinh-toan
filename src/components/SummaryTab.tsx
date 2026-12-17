import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AppState } from '../types/taskris';
import {
  ScheduleResult,
  getDateForWeekday,
  getWeekdayLabel,
  minsToTime,
} from '../utils/helpers';
import { AiContext, askAiPlan } from '../services/api';

interface SummaryTabProps {
  state: AppState;
  schedule: ScheduleResult;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({ state, schedule }) => {
  const [analysisLines, setAnalysisLines] = useState<string[] | null>(null);
  const [question, setQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const { scheduledTimeline, deferredTasks, totalDeferredMins } = schedule;
  const selectedDate = getDateForWeekday(state.selectedDay);
  const doneTasks = state.tasks.filter(
    (t) =>
      t.done &&
      (t.completedDate
        ? t.completedDate === selectedDate
        : t.completedDay === state.selectedDay)
  );
  const totalTasks = doneTasks.length + schedule.pendingTasks.length;
  const donePct = totalTasks ? Math.round((doneTasks.length / totalTasks) * 100) : 0;
  const defPct = totalTasks ? Math.round((deferredTasks.length / totalTasks) * 100) : 0;
  const focusMins = doneTasks.reduce(
    (acc, t) => acc + Math.max(30, Math.round((t.D * state.C) / 15) * 15),
    0
  );

  let eMorning = 0;
  let eAfternoon = 0;
  let eEvening = 0;
  scheduledTimeline.forEach((item) => {
    if (item.type === 'task') {
      const start = item.scheduledStart ?? 0;
      if (start < 12 * 60) eMorning += item.E;
      else if (start < 18 * 60) eAfternoon += item.E;
      else eEvening += item.E;
    }
  });

  const diff = state.C - state.initialC;
  const ringCircumference = 2 * Math.PI * 18;
  const ringOffset = ringCircumference - (donePct / 100) * ringCircumference;

  const generateTomorrowPlan = () => {
    const lines: string[] = [];

    if (doneTasks.length === 0 && totalTasks > 0) {
      lines.push(
        `Chưa có việc nào hoàn thành trong ${getWeekdayLabel(state.selectedDay)}. Hãy bắt đầu với 1 việc ngắn gọn dưới 30 phút để tạo đà.`
      );
    } else if (donePct >= 70) {
      lines.push(
        `Hiệu suất hôm nay rất tốt (${donePct}% hoàn thành, ${focusMins} phút tập trung). Nhịp độ hiện tại phù hợp để duy trì cho ngày mai.`
      );
    } else {
      lines.push(
        `Bạn đã hoàn thành ${doneTasks.length}/${totalTasks} việc (${focusMins} phút tập trung).`
      );
    }

    if (deferredTasks.length > 0) {
      const topDeferred = [...deferredTasks]
        .sort((a, b) => b.P - a.P)
        .slice(0, 2)
        .map((t) => t.name)
        .join('", "');
      lines.push(
        `Có ${deferredTasks.length} việc (${totalDeferredMins} phút) dời sang ngày mai. Nên xếp "${topDeferred}" vào khung giờ trống buổi sáng trước 11:00.`
      );
    } else {
      lines.push('Không có việc tồn đọng sang ngày mai — bạn có thể thêm mục tiêu mới hoặc nghỉ ngơi sớm.');
    }

    if (state.C > 1.15) {
      lines.push(
        `Hệ số hiệu chỉnh C đang là ${state.C.toFixed(2)}, cho thấy bạn thường cần thêm thời gian so với ước lượng ban đầu. Hệ thống đã tự động nới thêm thời lượng cho các lịch tiếp theo.`
      );
    } else if (state.C < 0.95) {
      lines.push(
        `Hệ số hiệu chỉnh C giảm xuống ${state.C.toFixed(2)} vì bạn hoàn thành sớm hơn dự kiến, giúp ghép thêm nhiều việc vào ngày mai.`
      );
    }

    setAnalysisLines(lines);
  };

  // Hỏi trợ lý AI (Qwen qua backend). Nếu lỗi thì dùng gợi ý theo quy tắc có sẵn.
  const askAssistant = async () => {
    const context: AiContext = {
      simTime: state.simTime,
      dayLabel: getWeekdayLabel(state.selectedDay),
      C: state.C,
      debtLimit: state.debtLimit,
      fixed: schedule.fixedForDay
        .filter((f) => !f.cancelled)
        .map((f) => ({ name: f.name, start: minsToTime(f.start), end: minsToTime(f.end) })),
      scheduled: scheduledTimeline.flatMap((item) =>
        item.type === 'task'
          ? [{
              name: item.name,
              start: minsToTime(item.scheduledStart ?? 0),
              end: minsToTime(item.scheduledEnd ?? 0),
              I: item.I,
              U: item.U,
              E: item.E,
            }]
          : []
      ),
      deferred: deferredTasks.map((t) => ({
        name: t.name,
        mins: t.realD,
        I: t.I,
        U: t.U,
        E: t.E,
      })),
      doneCount: doneTasks.length,
      totalCount: totalTasks,
    };

    setAiLoading(true);
    setAiNote(null);
    try {
      const { text } = await askAiPlan(context, question);
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) throw new Error('AI không trả về nội dung');
      setAnalysisLines(lines);
    } catch (err) {
      setAiNote(`Không dùng được trợ lý AI (${(err as Error).message}). Đang hiển thị gợi ý tự động.`);
      generateTomorrowPlan();
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 space-y-4">
        {/* Thẻ đen đầu trang */}
        <div className="bg-slate-900 text-white p-5 rounded-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">
              Báo cáo hiệu suất · {getWeekdayLabel(state.selectedDay)}
            </p>
            <h2 className="text-base font-bold mt-0.5 tracking-wide">
              Tổng kết & Tự hiệu chỉnh
            </h2>
          </div>

          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44">
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                className="text-slate-700"
              />
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="text-blue-400 transition-all duration-300"
              />
            </svg>
            <span className="absolute text-[10px] font-bold tabular-nums text-blue-300">
              {donePct}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 pt-3 border-t border-slate-800 text-center">
          <div>
            <p className="text-lg font-bold tabular-nums">
              {doneTasks.length}/{totalTasks}
            </p>
            <p className="text-[11px] text-slate-400">Hoàn thành</p>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums">{focusMins}p</p>
            <p className="text-[11px] text-slate-400">Tập trung</p>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-emerald-400">
              {deferredTasks.length}
            </p>
            <p className="text-[11px] text-slate-400">Bị dời</p>
          </div>
        </div>
      </div>

      {/* Tỷ lệ hoàn thành */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        <h3 className="text-xs font-bold text-slate-900">Tỷ lệ hoàn thành</h3>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-slate-600">Đã hoàn thành ({doneTasks.length} việc)</span>
            <span className="font-semibold text-slate-900 tabular-nums">{donePct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-300"
              style={{ width: `${donePct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-slate-600">
              Dời sang ngày mai ({deferredTasks.length} việc · {totalDeferredMins}p)
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">{defPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-300"
              style={{ width: `${defPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Mức độ sử dụng Năng lượng */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        <h3 className="text-xs font-bold text-slate-900">Mức độ sử dụng Năng lượng (E)</h3>
        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600">Sáng (08h–12h)</span>
              <span className="font-bold text-slate-900 tabular-nums">{eMorning} điểm E</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, eMorning * 10)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600">Chiều (13h–18h)</span>
              <span className="font-bold text-slate-900 tabular-nums">{eAfternoon} điểm E</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, eAfternoon * 10)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600">Tối (sau 18h · Gate 21h)</span>
              <span className="font-bold text-slate-900 tabular-nums">{eEvening} điểm E</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, eEvening * 10)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Biến động Hệ số cá nhân */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-1.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900">Biến động Hệ số cá nhân (C)</h3>
          <span className="text-xs font-bold text-blue-600 tabular-nums">
            {state.C.toFixed(2)} ({diff >= 0 ? '+' : ''}
            {diff.toFixed(2)})
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>08:00 · Khởi tạo đầu ngày</span>
          <span className="font-semibold text-slate-700 tabular-nums">
            {state.initialC.toFixed(2)} → {state.C.toFixed(2)}
          </span>
        </div>
      </div>

      </div>

      {/* Gợi ý & Lên kế hoạch ngày mai */}
      <div className="lg:col-span-6 bg-white p-5 rounded-2xl border border-slate-200/90 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <span>Gợi ý & Lên kế hoạch ngày mai</span>
        </div>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Hỏi trợ lý (không bắt buộc), vd: chiều nay nghỉ học thì xếp sao?"
          aria-label="Câu hỏi cho trợ lý AI"
          className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={askAssistant}
          disabled={aiLoading}
          className="w-full min-h-[44px] py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-semibold rounded-xl transition-colors"
        >
          {aiLoading ? 'Trợ lý AI đang phân tích…' : 'Phân tích & Đề xuất lịch ngày mai bằng AI'}
        </button>
        {aiNote && <p className="text-[11px] text-amber-700">{aiNote}</p>}

        {analysisLines && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700 leading-relaxed">
            {analysisLines.map((line, idx) => (
              <p key={idx}>{line}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
