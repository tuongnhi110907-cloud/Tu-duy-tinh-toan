import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Trash2 } from 'lucide-react';
import { AppState } from '../types/taskris';
import { ScheduleResult, formatShortDateTime, getDateForWeekday } from '../utils/helpers';
import { inferTask } from '../services/api';

interface TasksTabProps {
  state: AppState;
  schedule: ScheduleResult;
  onAddTask: (task: {
    name: string;
    D: number;
    I: number;
    E: number;
    U: number;
    startAt?: string;
    dueAt?: string;
  }) => void;
  onDropTask: (id: string) => void;
  onOpenFeedback: (id: string) => void;
}

const SMART_TEMPLATES = [
  { name: 'Lab Hệ thống máy tính', D: 90, I: 5, E: 5, U: 4 },
  { name: 'Giải toán rời rạc', D: 60, I: 4, E: 5, U: 4 },
  { name: 'Đọc sách', D: 45, I: 2, E: 1, U: 2 },
  { name: 'Báo cáo Thực tập', D: 90, I: 5, E: 4, U: 4 },
];

export const TasksTab: React.FC<TasksTabProps> = ({
  state,
  schedule,
  onAddTask,
  onDropTask,
  onOpenFeedback,
}) => {
  const [taskName, setTaskName] = useState('');
  const [inputError, setInputError] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [advD, setAdvD] = useState(60);
  const [advI, setAdvI] = useState(4);
  const [advE, setAdvE] = useState(3);
  const [advU, setAdvU] = useState(3);
  const [advStartAt, setAdvStartAt] = useState('');
  const [advDueAt, setAdvDueAt] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const selectedDate = getDateForWeekday(state.selectedDay);
  const upcomingTasks = state.tasks.filter(
    (t) => !t.done && t.startAt && t.startAt.length >= 10 && t.startAt.slice(0, 10) > selectedDate
  );

  const { pendingTasks, deferredTasks, totalDeferredMins } = schedule;
  const isOverloaded = totalDeferredMins > state.debtLimit;
  const lowestDeferred =
    deferredTasks.length > 0
      ? [...deferredTasks].sort((a, b) => a.P - b.P)[0]
      : null;

  const [apiError, setApiError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = taskName.trim();
    if (!trimmed) {
      setInputError(true);
      return;
    }
    setInputError(false);

    if (advancedOpen && advStartAt && advDueAt && advDueAt < advStartAt) {
      setDateError('Ngày giờ hết hạn phải sau ngày giờ bắt đầu.');
      return;
    }
    setDateError(null);

    if (advancedOpen) {
      onAddTask({
        name: trimmed,
        D: Math.max(15, advD),
        I: Math.min(5, Math.max(1, advI)),
        E: Math.min(5, Math.max(1, advE)),
        U: Math.min(5, Math.max(1, advU)),
        startAt: advStartAt || undefined,
        dueAt: advDueAt || undefined,
      });
    } else {
      // Backend đoán thời lượng, độ quan trọng, độ gấp, năng lượng từ tên việc
      try {
        const inferred = await inferTask(trimmed);
        setApiError(null);
        onAddTask({ name: trimmed, ...inferred });
      } catch (err) {
        setApiError((err as Error).message);
        return;
      }
    }
    setTaskName('');
    setAdvStartAt('');
    setAdvDueAt('');
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-4">
        {/* Box Thêm việc */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Thêm việc</h2>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={taskName}
              onChange={(e) => {
                setTaskName(e.target.value);
                if (inputError) setInputError(false);
              }}
              placeholder="Vd: Lab Hệ thống máy tính..."
              className={`flex-1 min-h-[44px] text-sm px-3.5 py-2 rounded-xl border bg-slate-50 focus:outline-none focus:bg-white ${
                inputError
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-slate-200 focus:border-blue-500'
              }`}
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shrink-0 transition-colors"
            >
              + Thêm
            </button>
          </div>
          {inputError && (
            <p className="text-xs text-red-600 font-medium">Vui lòng nhập tên công việc.</p>
          )}
          {apiError && <p className="text-xs text-red-600 font-medium">{apiError}</p>}
        </form>

        <div className="text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
          Mặc định nếu không rõ:{' '}
          <span className="font-semibold text-slate-700">D = 30p · I = 3 · E = 2 · U = 2</span>
        </div>

        {/* Mẫu thông minh 1 chạm */}
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">Mẫu thông minh 1 chạm:</p>
          <div className="grid grid-cols-2 gap-2">
            {SMART_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => onAddTask(tpl)}
                className="min-h-[44px] text-left text-xs px-3 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200/80 text-slate-700 font-medium truncate transition-colors"
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>

        {/* Tùy chỉnh nâng cao */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-600 py-1"
          >
            {advancedOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            <span>Tùy chỉnh nâng cao (không bắt buộc)</span>
          </button>

          {advancedOpen && (
            <div className="grid grid-cols-2 gap-2.5 mt-2.5 pt-3 border-t border-slate-100">
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">
                  Thời lượng D (phút)
                </label>
                <input
                  type="number"
                  value={advD}
                  onChange={(e) => setAdvD(Number(e.target.value) || 30)}
                  min={15}
                  step={15}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">
                  Độ quan trọng I (1-5)
                </label>
                <input
                  type="number"
                  value={advI}
                  onChange={(e) => setAdvI(Number(e.target.value) || 1)}
                  min={1}
                  max={5}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">
                  Năng lượng E (1-5)
                </label>
                <input
                  type="number"
                  value={advE}
                  onChange={(e) => setAdvE(Number(e.target.value) || 1)}
                  min={1}
                  max={5}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">
                  Khẩn cấp U (1-5)
                </label>
                <input
                  type="number"
                  value={advU}
                  onChange={(e) => setAdvU(Number(e.target.value) || 1)}
                  min={1}
                  max={5}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="adv-start-at" className="text-[11px] text-slate-500 block mb-1">
                  Ngày giờ bắt đầu
                </label>
                <input
                  id="adv-start-at"
                  type="datetime-local"
                  value={advStartAt}
                  onChange={(e) => {
                    setAdvStartAt(e.target.value);
                    if (dateError) setDateError(null);
                  }}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums bg-white"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="adv-due-at" className="text-[11px] text-slate-500 block mb-1">
                  Ngày giờ hết hạn
                </label>
                <input
                  id="adv-due-at"
                  type="datetime-local"
                  value={advDueAt}
                  onChange={(e) => {
                    setAdvDueAt(e.target.value);
                    if (dateError) setDateError(null);
                  }}
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs tabular-nums bg-white"
                />
              </div>
              {dateError && (
                <p className="col-span-2 text-xs text-red-600 font-medium">{dateError}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Cảnh báo Chế độ Sinh tồn (Chỉ hiện khi nợ > debtLimit) */}
      {isOverloaded && lowestDeferred && (
        <div className="p-4 rounded-2xl bg-red-600 text-white space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-xs">
            <Flame className="w-4 h-4 shrink-0" />
            <span>CHẾ ĐỘ SINH TỒN: Nợ vượt {state.debtLimit} phút!</span>
          </div>
          <p className="text-xs text-red-50 leading-relaxed">
            Tổng nợ ngày mai là {totalDeferredMins} phút. Gợi ý hủy bỏ việc &ldquo;
            {lowestDeferred.name}&rdquo; (ưu tiên thấp nhất) để giảm tải.
          </p>
        </div>
      )}

      </div>

      <div className="lg:col-span-7 space-y-4">
        {/* Hàng đợi ưu tiên */}
        <div>
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <h2 className="text-sm font-bold text-slate-900">Hàng đợi ưu tiên</h2>
          <span className="text-xs text-slate-500 font-medium tabular-nums">
            {pendingTasks.length} việc
          </span>
        </div>

        {pendingTasks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
            <p className="text-sm font-semibold text-slate-800">Không còn việc nào trong hàng đợi</p>
            <p className="text-xs text-slate-500 mt-1">
              Bạn đã hoàn thành toàn bộ công việc hôm nay.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingTasks.map((t) => {
              const isDeferred = t.status === 'deferred';
              return (
                <div
                  key={t.id}
                  className={`p-3.5 rounded-2xl bg-white border flex items-center justify-between gap-3 ${
                    t.overdue ? 'border-red-200' : 'border-slate-200/90'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 break-words">{t.name}</div>
                    {/* Đã ẩn chỉ số P = ... theo yêu cầu người dùng */}
                    <div className="mt-1 text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      {t.overdue && (
                        <>
                          <span className="font-semibold text-red-600">Quá hạn</span>
                          <span className="text-slate-300">·</span>
                        </>
                      )}
                      <span
                        className={
                          isDeferred ? 'text-amber-600 font-semibold' : 'text-slate-500'
                        }
                      >
                        {isDeferred ? 'Dời sang ngày mai' : 'Đã xếp hôm nay'}
                      </span>
                    </div>
                    {(t.startAt || t.dueAt) && (
                      <div className="mt-1 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        {t.startAt && <span>Bắt đầu: {formatShortDateTime(t.startAt)}</span>}
                        {t.dueAt && (
                          <span className={t.overdue ? 'text-red-600 font-semibold' : ''}>
                            Hạn: {formatShortDateTime(t.dueAt)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isDeferred && isOverloaded ? (
                      <button
                        type="button"
                        onClick={() => onDropTask(t.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-red-50 text-red-600 border border-red-200 text-xs font-bold"
                      >
                        Hủy
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onDropTask(t.id)}
                        className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors"
                        aria-label={`Xóa ${t.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenFeedback(t.id)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 text-xs font-semibold transition-colors"
                    >
                      Xong
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Việc chưa tới ngày bắt đầu */}
      {upcomingTasks.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="text-sm font-bold text-slate-900">Sắp tới</h2>
            <span className="text-xs text-slate-500 font-medium tabular-nums">
              {upcomingTasks.length} việc
            </span>
          </div>
          <div className="space-y-2.5">
            {upcomingTasks.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-2xl bg-white border border-slate-200/90 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 break-words">{t.name}</div>
                  <div className="mt-1 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    {t.startAt && <span>Bắt đầu: {formatShortDateTime(t.startAt)}</span>}
                    {t.dueAt && <span>Hạn: {formatShortDateTime(t.dueAt)}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDropTask(t.id)}
                  className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
                  aria-label={`Xóa ${t.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </section>
  );
};
