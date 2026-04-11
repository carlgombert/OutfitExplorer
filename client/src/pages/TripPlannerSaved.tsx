import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  deleteTripPackingList,
  readTripPackingLists,
} from "../util/tripPlanner";

export default function TripPlannerSaved() {
  const navigate = useNavigate();
  const [lists, setLists] = useState(readTripPackingLists());

  const hasLists = useMemo(() => lists.length > 0, [lists]);

  function handleDelete(id: string) {
    if (!window.confirm("Delete this saved packing list?")) return;
    deleteTripPackingList(id);
    setLists(readTripPackingLists());
  }

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">Saved Packing Lists</h1>
        <button
          onClick={() => navigate("/trip-planner")}
          className="btn-xp text-xs"
        >
          Back to Trip Planner
        </button>
      </div>

      {!hasLists ? (
        <div className="xp-card p-10 text-center text-xp-muted">
          <p className="text-sm">No saved packing lists yet.</p>
          <button
            onClick={() => navigate("/trip-planner/new")}
            className="btn-xp-green mt-3 text-xs"
          >
            Create New Trip Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {lists.map((list) => (
            <div key={list.id} className="xp-card p-3 space-y-2">
              <h2 className="font-bold text-sm truncate">{list.name}</h2>
              <p className="text-[11px] text-xp-muted">
                {new Date(list.startDate).toLocaleDateString()} to{" "}
                {new Date(list.endDate).toLocaleDateString()}
              </p>
              <p className="text-[11px] text-xp-muted">
                {list.items.length} unique items
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => navigate(`/trip-planner/list/${list.id}`)}
                  className="btn-xp-green !px-3 !py-1 text-xs"
                >
                  Open
                </button>
                <button
                  onClick={() => handleDelete(list.id)}
                  className="btn-xp !px-3 !py-1 text-xs text-red-600 font-bold"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
