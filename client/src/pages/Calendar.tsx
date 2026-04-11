import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchPlannedOutfits, removeOutfitPlan, fetchOutfits, planOutfit } from "../api/outfits";
import type { OutfitPlan } from "../api/outfits";

export default function Calendar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Navigation state (Year/Month)
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  
  // Scheduling state
  const [isScheduling, setIsScheduling] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [outfitPage, setOutfitPage] = useState(1);
  const outfitsPerPage = 6;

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfitPlans"] });
    },
  });

  const planMutation = useMutation({
    mutationFn: ({ outfitId, date }: { outfitId: string; date: string }) =>
      planOutfit(outfitId, date),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["outfitPlans"] });
      setIsScheduling(false);
      setSelectedOutfitId(null);
      setSelectedDate("");
    },
  });

  // Filter and group plans by date
  const groupedPlans = useMemo(() => {
    const grouped: Record<string, OutfitPlan[]> = {};
    
    // Filter plans for the selected month/year
    const filtered = plans.filter((plan) => {
      const planDate = new Date(plan.planned_date);
      return planDate.getMonth() === currentMonth && planDate.getFullYear() === currentYear;
    });

    // Sort plans by date
    filtered.sort((a, b) => new Date(a.planned_date).getTime() - new Date(b.planned_date).getTime());

    filtered.forEach((plan) => {
      const dateKey = new Date(plan.planned_date).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(plan);
    });

    return grouped;
  }, [plans, currentMonth, currentYear]);

  function prevMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  }

  const monthName = new Date(currentYear, currentMonth).toLocaleString(undefined, { month: 'long' });

  return (
    <div className="space-y-4">
      {isScheduling ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h1 className="text-lg font-bold">Schedule New Outfit</h1>
            <button 
              onClick={() => setIsScheduling(false)} 
              className="btn-xp text-xs"
            >
              &larr; Back to Calendar
            </button>
          </div>

          <div className="xp-card p-4 space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-xp-muted">Plan an outfit for a specific date.</p>
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-bold uppercase text-xp-muted">Date:</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded border border-[#7f9db9] bg-white px-2 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-xp-blue"
                />
              </div>
            </div>

            <div className="border-t border-[#aca899] pt-4">
              <p className="text-[10px] font-bold uppercase text-xp-muted mb-2 text-center text-xp-blue">Select Outfit from your collection</p>
              
              {loadingOutfits ? (
                <div className="p-12 text-center text-xs text-xp-muted italic">Loading outfits...</div>
              ) : outfitsData?.data.length === 0 ? (
                <div className="p-8 text-center text-xs text-xp-muted">No outfits found. Click "+ Add Outfit" to create one.</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {outfitsData?.data.map((outfit) => {
                    const isSelected = selectedOutfitId === outfit.id;
                    return (
                      <button
                        key={outfit.id}
                        onClick={() => setSelectedOutfitId(outfit.id)}
                        className={`xp-card p-2 flex flex-col items-center gap-1.5 transition-all relative text-left ${
                          isSelected ? "ring-2 ring-xp-blue bg-[#e8f0f7] scale-[1.02]" : "hover:bg-xp-silver"
                        }`}
                      >
                        <div className="w-full grid grid-cols-2 gap-0.5 bg-xp-silver border border-[#aca899] rounded overflow-hidden aspect-square">
                          {outfit.items.slice(0, 4).map((item, i) => (
                            <img key={i} src={item.image_data || undefined} alt="" className="w-full h-full object-cover" />
                          ))}
                          {Array.from({ length: Math.max(0, 4 - outfit.items.length) }).map((_, i) => (
                            <div key={i} className="bg-[#aca899]/20 w-full h-full" />
                          ))}
                        </div>
                        <span className="text-[10px] font-bold truncate w-full text-center">{outfit.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Outfit Pagination */}
              {outfitsData && outfitsData.meta.totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6 pb-2">
                  <button
                    onClick={() => setOutfitPage(p => Math.max(1, p - 1))}
                    disabled={outfitPage === 1}
                    className="btn-xp !px-3 !py-0.5 text-[10px]"
                  >
                    ← Prev
                  </button>
                  <span className="text-[10px] font-bold">Page {outfitPage} of {outfitsData.meta.totalPages}</span>
                  <button
                    onClick={() => setOutfitPage(p => Math.min(outfitsData.meta.totalPages, p + 1))}
                    disabled={outfitPage === outfitsData.meta.totalPages}
                    className="btn-xp !px-3 !py-0.5 text-[10px]"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#aca899]">
              <button 
                onClick={() => setIsScheduling(false)} 
                className="btn-xp"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  if (selectedOutfitId && selectedDate) {
                    planMutation.mutate({ outfitId: selectedOutfitId, date: selectedDate });
                  }
                }} 
                disabled={!selectedOutfitId || !selectedDate || planMutation.isPending}
                className="btn-xp-green !px-6"
              >
                {planMutation.isPending ? "Scheduling..." : "Schedule Outfit"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h1 className="text-lg font-bold">Outfit Calendar</h1>
            <div className="flex items-center gap-2">
              <button onClick={prevMonth} className="btn-xp !px-2">←</button>
              <div className="xp-card px-4 py-1.5 flex items-center justify-center font-bold text-sm min-w-[120px]">
                {monthName} {currentYear}
              </div>
              <button onClick={nextMonth} className="btn-xp !px-2">→</button>
              <button 
                onClick={() => {
                  setCurrentMonth(today.getMonth());
                  setCurrentYear(today.getFullYear());
                }} 
                className="btn-xp text-xs ml-2"
              >
                Today
              </button>
              <button 
                onClick={() => {
                  setSelectedDate(new Date().toISOString().split('T')[0]);
                  setIsScheduling(true);
                }}
                className="btn-xp-green text-xs"
              >
                + Add Plan
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="xp-card p-12 text-center text-xp-muted">
              <p className="text-sm">Loading your schedule…</p>
            </div>
          ) : Object.keys(groupedPlans).length === 0 ? (
            <div className="xp-card p-12 text-center text-xp-muted">
              <p className="text-sm mb-2">No outfits planned for this month</p>
              <p className="text-xs">
                Click <strong>"+ Add Plan"</strong> above to schedule an outfit!
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedPlans).map(([dateLabel, dayPlans]) => (
                <div key={dateLabel} className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted pl-1 border-l-4 border-xp-blue">
                    {dateLabel}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {dayPlans.map((plan) => (
                      <div
                        key={plan.id}
                        className="xp-card p-4 flex flex-col gap-2 relative group transition-all"
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm("Remove this plan?")) {
                              removePlanMutation.mutate(plan.id);
                            }
                          }}
                          disabled={removePlanMutation.isPending}
                          className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 cursor-pointer z-10"
                          title="Remove plan"
                        >
                          ✕
                        </button>
                        
                        <div 
                          onClick={() => navigate(`/outfits/${plan.outfit.id}`)}
                          className="cursor-pointer"
                        >
                          <div className="grid grid-cols-2 gap-1.5 mb-2">
                            {plan.outfit.items.slice(0, 4).map((item, i) => (
                              <img
                                key={i}
                                src={item.image_data || undefined}
                                alt={item.name}
                                className="aspect-square rounded bg-xp-silver flex items-center justify-center border border-[#aca899] overflow-hidden object-cover"
                              />
                            ))}
                            {Array.from({ length: Math.max(0, 4 - plan.outfit.items.length) }).map((_, i) => (
                              <div
                                key={`empty-${i}`}
                                className="aspect-square rounded bg-xp-silver flex items-center justify-center text-xl border border-[#aca899] text-xp-muted"
                              >
                                —
                              </div>
                            ))}
                          </div>
                          <h3 className="font-bold text-sm truncate">{plan.outfit.name}</h3>
                          <p className="text-[10px] text-xp-muted">
                            {plan.outfit.items.length} item{plan.outfit.items.length !== 1 && "s"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
