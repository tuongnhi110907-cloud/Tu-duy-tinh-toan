import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarPlus, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AppState, Weekday, WeeklyEvent } from '../types/taskris';
import {
  WEEKDAYS_ORDERED,
  formatDaysSummary,
  getWeekdayLabel,
  minsToTime,
  timeToMins,
} from '../utils/helpers';
import { fetchConflicts } from '../services/api';

interface WeeklyTabProps {
  state: AppState;
  onSaveWeeklyEvent: (event: Omit<WeeklyEvent, 'id'>, editId?: string) => void;
  onToggleWeeklyEnabled: (id: string) => void;
  onDeleteWeeklyEvent: (id: string) => void;
  onAddEmergencyEvent: (name: string, start: number, end: number, location: string) => void;
}

export const WeeklyTab: React.FC<WeeklyTabProps> = ({
  state,
  onSaveWeeklyEvent,
  onToggleWeeklyEnabled,
  onDeleteWeeklyEvent,
  onAddEmergencyEvent,
}) => {
  const [filterDay, setFilterDay] = useState<'all' | Weekday>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const [name, setName] = useState('');
  const [days, setDays] = useState<Weekday[]>([1, 3, 5]);
  const [startStr, setStartStr] = useState('09:00');
  const [endStr, setEndStr] = useState('10:30');
  const [location, setLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emName, setEmName] = useState('Họp đột xuất');
  const [emStart, setEmStart] = useState('14:00');
  const [emEnd, setEmEnd] = useState('15:30');
  const [emLoc, setEmLoc] = useState('Phòng họp trực tuyến');

  const openCreateForm = (preselectDay?: Weekday) => {
    setEditingId(undefined);
    setName('');
    setDays(preselectDay !== undefined ? [preselectDay] : [1, 3, 5]);
    setStartStr('09:00');
    setEndStr('10:30');
    setLocation('');
    setFormError(null);
    setFormOpen(true);
    setEmergencyOpen(false);
  };

  const openEditForm = (ev: WeeklyEvent) => {
    setEditingId(ev.id);
    setName(ev.name);
    setDays([...ev.days]);
    setStartStr(minsToTime(ev.start));
    setEndStr(minsToTime(ev.end));
    setLocation(ev.location);
    setFormError(null);
    setFormOpen(true);
    setEmergencyOpen(false);
  };

  const toggleDayInForm = (day: Weekday) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const startMins = timeToMins(startStr);
  const endMins = timeToMins(endStr);

  // Trùng lịch do backend Python kiểm tra mỗi khi đổi ngày / giờ trong form
  const [liveConflicts, setLiveConflicts] = useState<
    { day: Weekday; eventName: string; start: number; end: number }[]
  >([]);

  useEffect(() => {
    if (!formOpen || days.length === 0 || endMins <= startMins) {
      setLiveConflicts([]);
      return;
    }
    let cancelled = false;
    fetchConflicts(state.weeklyEvents, days, startMins, endMins, editingId)
      .then((res) => {
        if (!cancelled) setLiveConflicts(res.conflicts);
      })
      .catch(() => {
        if (!cancelled) setLiveConflicts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [formOpen, days, startMins, endMins, state.weeklyEvents, editingId]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Vui lòng nhập tên lịch cố định.');
      return;
    }
    if (days.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 ngày lặp lại trong tuần.');
      return;
    }
    if (endMins <= startMins) {
      setFormError('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }

    onSaveWeeklyEvent(
      {
        name: trimmed,
        days,
        start: startMins,
        end: endMins,
        location: location.trim(),
        enabled: true,
      },
      editingId
    );
    setFormOpen(false);
    setEditingId(undefined);
  };

  const handleSaveEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    const s = timeToMins(emStart);
    const en = timeToMins(emEnd);
    if (!emName.trim() || en <= s) return;
    onAddEmergencyEvent(emName.trim(), s, en, emLoc.trim());
    setEmergencyOpen(false);
  };

  const daysToDisplay =
    filterDay === 'all'
      ? WEEKDAYS_ORDERED
      : WEEKDAYS_ORDERED.filter((d) => d.value === filterDay);

  return (
    <section className="space-y-4">
      {/* Thanh hành động đầu trang */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Lịch cố định hằng tuần</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lịch học, ca làm hoặc hoạt động lặp lại theo thứ để hệ thống tự né giờ khi xếp việc.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openCreateForm(filterDay === 'all' ? undefined : filterDay)}
            className="flex-1 min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm lịch hằng tuần</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEmergencyOpen((v) => !v);
              setFormOpen(false);
            }}
            className="min-h-[44px] px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Đột xuất</span>
          </button>
        </div>

        {/* Bộ lọc Thứ 2 - Chủ nhật */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => setFilterDay('all')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
              filterDay === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Cả tuần
          </button>
          {WEEKDAYS_ORDERED.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setFilterDay(d.value)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                filterDay === d.value
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {d.short}
            </button>
          ))}
        </div>
      </div>

      {/* Form thêm / sửa lịch cố định hằng tuần */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-blue-200 p-4 space-y-3.5 shadow-sm animate-sheet-up"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Chỉnh sửa lịch cố định' : 'Tạo lịch cố định hằng tuần'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Đóng biểu mẫu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tên lịch / Môn học
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vd: Toán cao cấp, Thực tập tại công ty..."
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">Lặp lại vào các thứ</label>
              <div className="flex gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDays([1, 3, 5])}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  2-4-6
                </button>
                <button
                  type="button"
                  onClick={() => setDays([2, 4, 6])}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  3-5-7
                </button>
                <button
                  type="button"
                  onClick={() => setDays([1, 2, 3, 4, 5])}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  T2–T6
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS_ORDERED.map((d) => {
                const active = days.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDayInForm(d.value)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bắt đầu</label>
              <input
                type="time"
                value={startStr}
                onChange={(e) => setStartStr(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm tabular-nums rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kết thúc</label>
              <input
                type="time"
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm tabular-nums rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Địa điểm / Ghi chú (không bắt buộc)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Vd: Phòng B203, Google Meet..."
              className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          {liveConflicts.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Trùng khung giờ: </span>
                {liveConflicts
                  .slice(0, 2)
                  .map(
                    (c) =>
                      `${getWeekdayLabel(c.day)} (${c.eventName} ${minsToTime(c.start)}–${minsToTime(
                        c.end
                      )})`
                  )
                  .join('; ')}
              </div>
            </div>
          )}

          {formError && (
            <p className="text-xs font-semibold text-red-600">{formError}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {editingId ? 'Lưu thay đổi' : 'Lưu lịch cố định'}
            </button>
          </div>
        </form>
      )}

      {/* Form thêm sự kiện đột xuất cho ngày đang xem */}
      {emergencyOpen && (
        <form
          onSubmit={handleSaveEmergency}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 animate-sheet-up"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Thêm việc đột xuất · {getWeekdayLabel(state.selectedDay)}
            </h3>
            <button
              type="button"
              onClick={() => setEmergencyOpen(false)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            type="text"
            value={emName}
            onChange={(e) => setEmName(e.target.value)}
            placeholder="Tên sự kiện đột xuất..."
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="time"
              value={emStart}
              onChange={(e) => setEmStart(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm tabular-nums rounded-xl border border-slate-200 bg-slate-50"
            />
            <input
              type="time"
              value={emEnd}
              onChange={(e) => setEmEnd(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm tabular-nums rounded-xl border border-slate-200 bg-slate-50"
            />
          </div>
          <input
            type="text"
            value={emLoc}
            onChange={(e) => setEmLoc(e.target.value)}
            placeholder="Địa điểm..."
            className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
          >
            Chèn vào {getWeekdayLabel(state.selectedDay)}
          </button>
        </form>
      )}

      {/* Thời khóa biểu cố định theo từng thứ trong tuần */}
      <div className={filterDay === 'all' ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-3'}>
        {daysToDisplay.map((dayObj) => {
          const dayEvents = state.weeklyEvents
            .filter((ev) => ev.days.includes(dayObj.value))
            .sort((a, b) => a.start - b.start);

          return (
            <div
              key={dayObj.value}
              className="bg-white rounded-2xl border border-slate-200/90 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">{dayObj.label}</h3>
                <span className="text-xs text-slate-400">
                  {dayEvents.length > 0 ? `${dayEvents.length} lịch cố định` : 'Trống cả ngày'}
                </span>
              </div>

              {dayEvents.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openCreateForm(dayObj.value)}
                  className="w-full py-2.5 rounded-xl border border-dashed border-slate-200 text-xs font-medium text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-colors"
                >
                  + Thêm lịch cho {dayObj.label}
                </button>
              ) : (
                <div className="space-y-2">
                  {dayEvents.map((ev) => (
                    <div
                      key={`${dayObj.value}-${ev.id}`}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        ev.enabled
                          ? 'bg-slate-50 border-slate-200/80'
                          : 'bg-slate-50/50 border-slate-100 opacity-60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-blue-700 tabular-nums">
                          {minsToTime(ev.start)} – {minsToTime(ev.end)}
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                          {ev.name}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 truncate">
                          {ev.location && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{ev.location}</span>
                            </span>
                          )}
                          {ev.location && <span>·</span>}
                          <span>{formatDaysSummary(ev.days)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditForm(ev)}
                          className="min-w-[38px] min-h-[38px] rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-blue-600 flex items-center justify-center"
                          aria-label={`Sửa ${ev.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWeeklyEvent(ev.id)}
                          className="min-w-[38px] min-h-[38px] rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-red-600 flex items-center justify-center"
                          aria-label={`Xóa ${ev.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Quản lý danh sách mẫu lặp lại (Bật/Tắt nhanh) */}
      {state.weeklyEvents.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-800">Bật / Tắt nhanh lịch lặp lại</h3>
          <div className="divide-y divide-slate-100">
            {state.weeklyEvents.map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{ev.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {formatDaysSummary(ev.days)} · {minsToTime(ev.start)}–{minsToTime(ev.end)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWeeklyEnabled(ev.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    ev.enabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  {ev.enabled ? 'Đang bật' : 'Tạm tắt'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
