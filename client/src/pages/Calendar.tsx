import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchPlannedOutfits, removeOutfitPlan, fetchOutfits, planOutfit } from "../api/outfits";
import type { OutfitPlan } from "../api/outfits";

// ── Inline SVG icons (sourced from svgrepo.com) ──────────────────────────────

const ChevronLeftIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const XIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const PlusIcon = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

// ── Calendar helpers ──────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_ABBR = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay(); // 0 = Sunday
}

/** Build a YYYY-MM-DD string without timezone ambiguity. */
function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Format a YYYY-MM-DD key for human-readable display. */
function formatDateKey(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function Calendar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const today = new Date();
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  // Month navigation
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());

  // Selected day (for the detail panel below the grid)
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Scheduling view state
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [outfitPage, setOutfitPage] = useState(1);
  const outfitsPerPage = 6;

  // ── Queries & mutations ───────────────────────────────────────────────────

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["outfitPlans"],
    queryFn: fetchPlannedOutfits,
  });

  const { data: outfitsData, isLoading: loadingOutfits } = useQuery({
    queryKey: ["outfits", outfitPage, outfitsPerPage],
    queryFn: () => fetchOutfits(outfitPage, outfitsPerPage),
    enabled: isScheduling,
  });

  const removePlanMutation = useMutation({
    mutationFn: (id: string) => removeOutfitPlan(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["outfitPlans"] }),
  });

  const planMutation = useMutation({
    mutationFn: ({ outfitId, date }: { outfitId: string; date: string }) =>
      planOutfit(outfitId, date),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfitPlans"] });
      setIsScheduling(false);
      setSelectedOutfitId(null);
      setScheduleDate("");
    },
  });

  // ── Derived data ──────────────────────────────────────────────────────────

  /**
   * Group plans by YYYY-MM-DD key. Using the raw date string avoids the
   * classic timezone bug where `new Date("2024-01-15")` (UTC midnight) gets
   * shifted to Jan 14 in UTC-N timezones.
   */
  const plansByDate = useMemo(() => {
    const map: Record<string, OutfitPlan[]> = {};
    plans.forEach((plan) => {
      const key = plan.planned_date.slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(plan);
    });
    return map;
  }, [plans]);

  /** Build the flat array of cells (prev-month padding + current + next-month padding). */
  const calendarCells = useMemo(() => {
    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const firstDayOfWeek = getFirstDayOfWeek(currentYear, currentMonth);

    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear  = currentMonth === 0 ? currentYear - 1 : currentYear;
    const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth);

    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextYear  = currentMonth === 11 ? currentYear + 1 : currentYear;

    const cells: Array<{ key: string; day: number; isCurrentMonth: boolean }> = [];

    // Trailing days from the previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({ key: toDateKey(prevYear, prevMonth, d), day: d, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ key: toDateKey(currentYear, currentMonth, d), day: d, isCurrentMonth: true });
    }

    // Leading days of the next month to complete the final row
    const remaining = Math.ceil(cells.length / 7) * 7 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push({ key: toDateKey(nextYear, nextMonth, d), day: d, isCurrentMonth: false });
    }

    return cells;
  }, [currentYear, currentMonth]);

  const selectedDayPlans: OutfitPlan[] = plansByDate[selectedDateKey] ?? [];

  // ── Navigation helpers ────────────────────────────────────────────────────

  function prevMonth() {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear((y) => y - 1); }
    else setCurrentMonth((m) => m - 1);
  }

  function nextMonth() {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear((y) => y + 1); }
    else setCurrentMonth((m) => m + 1);
  }

  function goToToday() {
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
    setSelectedDateKey(todayKey);
  }

  function openSchedule(dateKey: string) {
    setScheduleDate(dateKey);
    setSelectedOutfitId(null);
    setOutfitPage(1);
    setIsScheduling(true);
  }

  // ── Schedule view ─────────────────────────────────────────────────────────

  if (isScheduling) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-lg font-bold">Schedule Outfit</h1>
          <button
            onClick={() => setIsScheduling(false)}
            className="btn-xp flex items-center gap-1.5 text-xs"
          >
            <ChevronLeftIcon />
            Back to Calendar
          </button>
        </div>

        <div className="xp-card p-4 space-y-4">
          {/* Date picker */}
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-xp-muted">Choose a date and select an outfit to plan.</p>
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-bold uppercase text-xp-muted">Date:</label>
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="rounded border border-[#7f9db9] bg-white px-2 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-xp-blue"
              />
            </div>
          </div>

          {/* Outfit picker */}
          <div className="border-t border-[#aca899] pt-4">
            <p className="text-[10px] font-bold uppercase mb-3 text-center text-xp-blue">
              Select Outfit from your collection
            </p>

            {loadingOutfits ? (
              <div className="p-12 text-center text-xs text-xp-muted italic">Loading outfits...</div>
            ) : outfitsData?.data.length === 0 ? (
              <div className="p-8 text-center text-xs text-xp-muted">
                No outfits found. Create one in the Outfits section first.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {outfitsData?.data.map((outfit) => {
                  const isSelected = selectedOutfitId === outfit.id;
                  return (
                    <button
                      key={outfit.id}
                      onClick={() => setSelectedOutfitId(outfit.id)}
                      className={`xp-card p-2 flex flex-col items-center gap-1.5 cursor-pointer transition-all relative text-left ${
                        isSelected
                          ? "ring-4 ring-xp-green bg-[#e8f5e9] dark:bg-[#1e3a28] scale-[0.98]"
                          : "hover:bg-xp-silver"
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute top-1 right-1 bg-xp-green text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shadow-md z-10">
                          ✓
                        </div>
                      )}
                      <div className="w-full grid grid-cols-2 gap-0.5 border border-[#aca899] rounded overflow-hidden">
                        {outfit.items.slice(0, 4).map((item, i) => (
                          <div key={i} className="aspect-square bg-xp-silver overflow-hidden">
                            <img src={item.image_data || undefined} alt="" className="w-full h-full object-cover" />
                          </div>
                        ))}
                        {Array.from({ length: Math.max(0, 4 - outfit.items.length) }).map((_, i) => (
                          <div key={i} className="aspect-square bg-[#aca899]/20" />
                        ))}
                      </div>
                      <span className="text-[10px] font-bold truncate w-full text-center">{outfit.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {outfitsData && outfitsData.meta.totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-4">
                <button
                  onClick={() => setOutfitPage((p) => Math.max(1, p - 1))}
                  disabled={outfitPage === 1}
                  className="btn-xp flex items-center gap-1 !px-3 !py-0.5 text-[10px] disabled:opacity-40"
                >
                  <ChevronLeftIcon /> Prev
                </button>
                <span className="text-[10px] font-bold">
                  Page {outfitPage} of {outfitsData.meta.totalPages}
                </span>
                <button
                  onClick={() => setOutfitPage((p) => Math.min(outfitsData.meta.totalPages, p + 1))}
                  disabled={outfitPage === outfitsData.meta.totalPages}
                  className="btn-xp flex items-center gap-1 !px-3 !py-0.5 text-[10px] disabled:opacity-40"
                >
                  Next <ChevronRightIcon />
                </button>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t border-[#aca899]">
            <button onClick={() => setIsScheduling(false)} className="btn-xp">
              Cancel
            </button>
            <button
              onClick={() => {
                if (selectedOutfitId && scheduleDate) {
                  planMutation.mutate({ outfitId: selectedOutfitId, date: scheduleDate });
                }
              }}
              disabled={!selectedOutfitId || !scheduleDate || planMutation.isPending}
              className="btn-xp-green !px-6 disabled:opacity-50"
            >
              {planMutation.isPending ? "Scheduling..." : "Schedule Outfit"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Calendar view ─────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">Outfit Calendar</h1>
        <div className="flex items-center gap-2">
          <button onClick={goToToday} className="btn-xp text-xs">
            Today
          </button>
          <button
            onClick={() => openSchedule(selectedDateKey)}
            className="btn-xp-green flex items-center gap-1.5 text-xs"
          >
            <PlusIcon />
            Add Plan
          </button>
        </div>
      </div>

      {/* Calendar card */}
      <div className="xp-card p-3 space-y-2">
        {/* Month navigation */}
        <div className="flex items-center justify-between">
          <button
            onClick={prevMonth}
            className="btn-xp !px-2 !py-1.5"
            aria-label="Previous month"
          >
            <ChevronLeftIcon />
          </button>
          <span className="font-bold text-sm select-none">
            {MONTH_NAMES[currentMonth]} {currentYear}
          </span>
          <button
            onClick={nextMonth}
            className="btn-xp !px-2 !py-1.5"
            aria-label="Next month"
          >
            <ChevronRightIcon />
          </button>
        </div>

        {/* Day-of-week header row */}
        <div className="grid grid-cols-7">
          {DAY_ABBR.map((d) => (
            <div
              key={d}
              className="text-center text-[10px] font-bold uppercase text-xp-muted py-1"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        {isLoading ? (
          <div className="py-10 text-center text-xs text-xp-muted italic">Loading...</div>
        ) : (
          <div className="grid grid-cols-7 gap-px bg-[#aca899] dark:bg-[#3a3a5c] border border-[#aca899] dark:border-[#3a3a5c]">
            {calendarCells.map((cell) => {
              const isToday    = cell.key === todayKey;
              const isSelected = cell.key === selectedDateKey;
              const cellPlans  = plansByDate[cell.key] ?? [];

              return (
                <button
                  key={cell.key}
                  onClick={() => {
                    setSelectedDateKey(cell.key);
                    // If the user taps a cell from an adjacent month, navigate there
                    if (!cell.isCurrentMonth) {
                      const [y, m] = cell.key.split("-").map(Number);
                      setCurrentYear(y);
                      setCurrentMonth(m - 1);
                    }
                  }}
                  className={`
                    flex flex-col items-center justify-start pt-1 pb-1 min-h-[44px] transition-colors
                    ${isSelected
                      ? "bg-[#dde8f7] dark:bg-[#1e2a40]"
                      : cell.isCurrentMonth
                        ? "bg-white dark:bg-[#1e1e2f] hover:bg-[#f0f4fb] dark:hover:bg-[#252545]"
                        : "bg-[#f5f3ec] dark:bg-[#181820] hover:bg-[#eae8e0] dark:hover:bg-[#222232]"
                    }
                  `}
                >
                  {/* Day number */}
                  <span
                    className={`
                      text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full leading-none
                      ${isToday
                        ? "bg-xp-blue text-white"
                        : isSelected
                          ? "text-xp-blue"
                          : cell.isCurrentMonth
                            ? "text-[#222] dark:text-[#d4d4d4]"
                            : "text-xp-muted dark:text-[#5a5a7a]"
                      }
                    `}
                  >
                    {cell.day}
                  </span>

                  {/* Plan indicator dots (up to 3) */}
                  {cellPlans.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center max-w-[32px]">
                      {cellPlans.slice(0, 3).map((_, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-xp-blue flex-shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected day detail panel */}
      <div className="xp-card p-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted pl-1 border-l-4 border-xp-blue truncate">
            {formatDateKey(selectedDateKey)}
          </h2>
          <button
            onClick={() => openSchedule(selectedDateKey)}
            className="btn-xp-green flex items-center gap-1.5 !px-3 !py-1 text-xs shrink-0"
          >
            <PlusIcon />
            Add Outfit
          </button>
        </div>

        {selectedDayPlans.length === 0 ? (
          <p className="text-xs text-xp-muted text-center py-4">
            No outfits planned for this day. Select a day on the calendar or click
            {" "}<strong>Add Outfit</strong> to get started.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {selectedDayPlans.map((plan) => (
              <div
                key={plan.id}
                className="xp-card p-3 flex gap-3 items-start group transition-all"
              >
                {/* Outfit thumbnail (navigates to outfit detail) */}
                <button
                  onClick={() => navigate(`/outfits/${plan.outfit.id}`)}
                  className="grid grid-cols-2 grid-rows-2 gap-0.5 w-14 h-14 shrink-0 bg-xp-silver border border-[#aca899] rounded overflow-hidden"
                  title="View outfit"
                >
                  {plan.outfit.items.slice(0, 4).map((item, i) => (
                    <div key={i} className="overflow-hidden">
                      <img
                        src={item.image_data || undefined}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                  {Array.from({ length: Math.max(0, 4 - plan.outfit.items.length) }).map((_, i) => (
                    <div key={`empty-${i}`} className="bg-[#aca899]/20" />
                  ))}
                </button>

                {/* Outfit info */}
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => navigate(`/outfits/${plan.outfit.id}`)}
                >
                  <h3 className="font-bold text-sm truncate">{plan.outfit.name}</h3>
                  <p className="text-[10px] text-xp-muted">
                    {plan.outfit.items.length} item{plan.outfit.items.length !== 1 && "s"}
                  </p>
                </div>

                {/* Remove button — always visible for touch accessibility */}
                <button
                  onClick={() => {
                    if (window.confirm("Remove this plan?")) {
                      removePlanMutation.mutate(plan.id);
                    }
                  }}
                  disabled={removePlanMutation.isPending}
                  className="shrink-0 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  title="Remove plan"
                  aria-label="Remove plan"
                >
                  <XIcon />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
