import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchOutfits, fetchPlannedOutfits, planOutfit } from "../api/outfits";
import type { OutfitPlan } from "../api/outfits";
import {
  buildTripPackingItems,
  toDateKey,
  upsertTripPackingList,
} from "../util/tripPlanner";
import chevronLeftIcon from "../assets/chevron-left.svg";
import chevronRightIcon from "../assets/chevron-right.svg";
import plusIcon from "../assets/plus.svg";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_ABBR = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function isDateInRange(dateKey: string, startDate: string, endDate: string) {
  if (!startDate || !endDate) return false;
  return dateKey >= startDate && dateKey <= endDate;
}

export default function TripPlannerCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const today = new Date();
  const todayKey = toDateKey(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const [tripName, setTripName] = useState("");
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [outfitPage, setOutfitPage] = useState(1);
  const outfitsPerPage = 6;

  const [startDate, setStartDate] = useState(todayKey);
  const [endDate, setEndDate] = useState(todayKey);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["outfitPlans"],
    queryFn: fetchPlannedOutfits,
  });

  const { data: outfitsData, isLoading: loadingOutfits } = useQuery({
    queryKey: ["outfits", outfitPage, outfitsPerPage],
    queryFn: () => fetchOutfits(outfitPage, outfitsPerPage),
    enabled: isScheduling,
  });

  const planMutation = useMutation({
    mutationFn: ({ outfitId, date }: { outfitId: string; date: string }) =>
      planOutfit(outfitId, date),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfitPlans"] });
      setSelectedOutfitId(null);
      setScheduleDate("");
      setIsScheduling(false);
    },
  });

  const plansByDate = useMemo(() => {
    const map: Record<string, OutfitPlan[]> = {};
    plans.forEach((plan) => {
      const key = plan.planned_date.slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(plan);
    });
    return map;
  }, [plans]);

  const selectedDayPlans = plansByDate[selectedDateKey] ?? [];

  const includedPlans = useMemo(() => {
    if (!startDate || !endDate) return [] as OutfitPlan[];
    const [from, to] =
      startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
    return plans.filter((plan) => {
      const dateKey = plan.planned_date.slice(0, 10);
      return isDateInRange(dateKey, from, to);
    });
  }, [plans, startDate, endDate]);

  const [rangeStart, rangeEnd] = useMemo(() => {
    if (!startDate || !endDate) return ["", ""];
    return startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
  }, [startDate, endDate]);

  const uniqueIncludedOutfits = useMemo(() => {
    const map = new Map<string, OutfitPlan["outfit"]>();
    includedPlans.forEach((plan) => {
      if (!map.has(plan.outfit.id)) map.set(plan.outfit.id, plan.outfit);
    });
    return Array.from(map.values());
  }, [includedPlans]);

  const calendarCells = useMemo(() => {
    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const firstDayOfWeek = getFirstDayOfWeek(currentYear, currentMonth);

    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth);

    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;

    const cells: Array<{ key: string; day: number; isCurrentMonth: boolean }> =
      [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({
        key: toDateKey(prevYear, prevMonth, d),
        day: d,
        isCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        key: toDateKey(currentYear, currentMonth, d),
        day: d,
        isCurrentMonth: true,
      });
    }

    const remaining = Math.ceil(cells.length / 7) * 7 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push({
        key: toDateKey(nextYear, nextMonth, d),
        day: d,
        isCurrentMonth: false,
      });
    }

    return cells;
  }, [currentYear, currentMonth]);

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
      return;
    }
    setCurrentMonth((m) => m - 1);
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
      return;
    }
    setCurrentMonth((m) => m + 1);
  }

  function openSchedule(dateKey: string) {
    setScheduleDate(dateKey);
    setSelectedOutfitId(null);
    setOutfitPage(1);
    setIsScheduling(true);
  }

  function generatePackingListAndGo() {
    if (includedPlans.length === 0) return;
    const items = buildTripPackingItems(includedPlans);
    if (items.length === 0) return;

    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    const [from, to] =
      startDate <= endDate ? [startDate, endDate] : [endDate, startDate];

    upsertTripPackingList({
      id,
      name: tripName.trim() || "Trip Plan",
      startDate: from,
      endDate: to,
      createdAt: new Date().toISOString(),
      items,
      outfitPlanIds: includedPlans.map((plan) => plan.id),
    });

    navigate(`/trip-planner/list/${id}`);
  }

  if (isScheduling) {
    return (
      <div className="space-y-4 max-w-5xl mx-auto">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-lg font-bold">Schedule Outfit</h1>
          <button
            onClick={() => setIsScheduling(false)}
            className="btn-xp flex items-center gap-1.5 text-xs"
          >
            <img src={chevronLeftIcon} alt="" className="w-3.5 h-3.5" />
            Back to Trip Plan
          </button>
        </div>

        <div className="xp-card p-4 space-y-4">
          <div className="border-t border-[#aca899] pt-4">
            <p className="text-[10px] font-bold uppercase mb-3 text-center text-xp-blue">
              Select Outfit from your collection
            </p>

            {loadingOutfits ? (
              <div className="p-12 text-center text-xs text-xp-muted italic">
                Loading outfits...
              </div>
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
                          <div
                            key={i}
                            className="aspect-square bg-xp-silver overflow-hidden"
                          >
                            <img
                              src={item.image_data || undefined}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                        {Array.from({
                          length: Math.max(0, 4 - outfit.items.length),
                        }).map((_, i) => (
                          <div
                            key={i}
                            className="aspect-square bg-[#aca899]/20"
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-bold truncate w-full text-center">
                        {outfit.name}
                      </span>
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
                  <img src={chevronLeftIcon} alt="" className="w-3.5 h-3.5" />{" "}
                  Prev
                </button>
                <span className="text-[10px] font-bold">
                  Page {outfitPage} of {outfitsData.meta.totalPages}
                </span>
                <button
                  onClick={() =>
                    setOutfitPage((p) =>
                      Math.min(outfitsData.meta.totalPages, p + 1),
                    )
                  }
                  disabled={outfitPage === outfitsData.meta.totalPages}
                  className="btn-xp flex items-center gap-1 !px-3 !py-0.5 text-[10px] disabled:opacity-40"
                >
                  Next{" "}
                  <img src={chevronRightIcon} alt="" className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#aca899]">
            <button onClick={() => setIsScheduling(false)} className="btn-xp">
              Cancel
            </button>
            <button
              onClick={() => {
                if (selectedOutfitId && scheduleDate) {
                  planMutation.mutate({
                    outfitId: selectedOutfitId,
                    date: scheduleDate,
                  });
                }
              }}
              disabled={
                !selectedOutfitId || !scheduleDate || planMutation.isPending
              }
              className="btn-xp-green !px-6 disabled:opacity-50"
            >
              {planMutation.isPending ? "Scheduling..." : "Schedule Outfit"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-lg font-bold">Create New Trip Plan</h1>
        <button
          onClick={() => navigate("/trip-planner")}
          className="btn-xp text-xs"
        >
          Back to Trip Planner
        </button>
      </div>

      <div className="xp-card p-3 space-y-2">
        <label className="text-xs font-bold" htmlFor="trip-name">
          Trip Name
        </label>
        <input
          id="trip-name"
          value={tripName}
          onChange={(e) => setTripName(e.target.value)}
          placeholder="Weekend Trip"
          className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
        />
      </div>

      <div className="xp-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted">
            Plan Outfits
          </h2>
          <button
            onClick={() => setSelectedDateKey(todayKey)}
            className="btn-xp text-xs !px-3 !py-1"
          >
            Today
          </button>
        </div>

        <div className="flex items-center justify-between">
          <button
            onClick={prevMonth}
            className="btn-xp !px-2 !py-1.5"
            aria-label="Previous month"
          >
            <img src={chevronLeftIcon} alt="" className="w-3.5 h-3.5" />
          </button>
          <span className="font-bold text-sm select-none">
            {MONTH_NAMES[currentMonth]} {currentYear}
          </span>
          <button
            onClick={nextMonth}
            className="btn-xp !px-2 !py-1.5"
            aria-label="Next month"
          >
            <img src={chevronRightIcon} alt="" className="w-3.5 h-3.5" />
          </button>
        </div>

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

        {isLoading ? (
          <div className="py-10 text-center text-xs text-xp-muted italic">
            Loading...
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-px bg-[#aca899] dark:bg-[#3a3a5c] border border-[#aca899] dark:border-[#3a3a5c]">
            {calendarCells.map((cell) => {
              const isSelected = cell.key === selectedDateKey;
              const isInTripRange =
                !!rangeStart &&
                !!rangeEnd &&
                isDateInRange(cell.key, rangeStart, rangeEnd);
              const cellPlans = plansByDate[cell.key] ?? [];

              return (
                <button
                  key={cell.key}
                  onClick={() => {
                    setSelectedDateKey(cell.key);
                    if (!cell.isCurrentMonth) {
                      const [y, m] = cell.key.split("-").map(Number);
                      setCurrentYear(y);
                      setCurrentMonth(m - 1);
                    }
                  }}
                  className={`
                    flex flex-col items-center justify-start pt-1 pb-1 min-h-[44px] transition-colors
                    ${
                      isSelected
                        ? "bg-[#dde8f7] dark:bg-[#1e2a40]"
                        : isInTripRange
                          ? "bg-[#e8f5e9] dark:bg-[#1e3a28]"
                          : cell.isCurrentMonth
                            ? "bg-white dark:bg-[#1e1e2f] hover:bg-[#f0f4fb] dark:hover:bg-[#252545]"
                            : "bg-[#f5f3ec] dark:bg-[#181820] hover:bg-[#eae8e0] dark:hover:bg-[#222232]"
                    }
                  `}
                >
                  <span
                    className={`
                      text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full leading-none
                      ${
                        isSelected
                          ? "text-xp-blue"
                          : isInTripRange
                            ? "text-[#2d6e2d] dark:text-[#7ddc6b]"
                            : "text-[#222] dark:text-[#d4d4d4]"
                      }
                    `}
                  >
                    {cell.day}
                  </span>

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

        <div className="flex items-center justify-between gap-2 flex-wrap border-t border-[#aca899] pt-3">
          <p className="text-xs text-xp-muted">{selectedDateKey}</p>
          <button
            onClick={() => openSchedule(selectedDateKey)}
            className="btn-xp-green flex items-center gap-1.5 !px-3 !py-1 text-xs shrink-0"
          >
            <img
              src={plusIcon}
              alt=""
              className="w-3 h-3 brightness-0 invert"
            />
            Add Outfit
          </button>
        </div>

        {selectedDayPlans.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {selectedDayPlans.map((plan) => (
              <div
                key={plan.id}
                className="xp-card p-2 flex gap-2 items-center"
              >
                <div className="grid grid-cols-2 grid-rows-2 gap-0.5 w-12 h-12 shrink-0 bg-xp-silver border border-[#aca899] rounded overflow-hidden">
                  {plan.outfit.items.slice(0, 4).map((item, i) => (
                    <div key={i} className="overflow-hidden">
                      <img
                        src={item.image_data || undefined}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {plan.outfit.name}
                  </p>
                  <p className="text-[10px] text-xp-muted">
                    {plan.outfit.items.length} items
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="xp-card p-3 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted">
          Trip Date Range
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" htmlFor="start-date">
              Start Date
            </label>
            <input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" htmlFor="end-date">
              End Date
            </label>
            <input
              id="end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
            />
          </div>
        </div>
      </div>

      <div className="xp-card p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted">
            Outfits Included in Trip Range
          </h2>
          <p className="text-xs text-xp-muted">
            {includedPlans.length} planned outfit days
          </p>
        </div>

        {uniqueIncludedOutfits.length === 0 ? (
          <p className="text-xs text-xp-muted text-center py-4">
            No outfits found in selected date range.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {uniqueIncludedOutfits.map((outfit) => (
              <div
                key={outfit.id}
                className="xp-card p-3 flex gap-2 items-center"
              >
                <div className="grid grid-cols-2 grid-rows-2 gap-0.5 w-12 h-12 shrink-0 bg-xp-silver border border-[#aca899] rounded overflow-hidden">
                  {outfit.items.slice(0, 4).map((item, i) => (
                    <div key={i} className="overflow-hidden">
                      <img
                        src={item.image_data || undefined}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{outfit.name}</p>
                  <p className="text-[10px] text-xp-muted">
                    {outfit.items.length} items
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end border-t border-[#aca899] pt-3">
          <button
            onClick={generatePackingListAndGo}
            disabled={includedPlans.length === 0}
            className="btn-xp-green !px-4 !py-1.5 text-xs disabled:opacity-40"
          >
            Generate Packing List
          </button>
        </div>
      </div>
    </div>
  );
}
