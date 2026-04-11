import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  deleteTripPackingList,
  downloadTripPackingList,
  readTripPackingLists,
  upsertTripPackingList,
} from "../util/tripPlanner";
import type { SavedTripPackingList } from "../util/tripPlanner";
import checkSquareIcon from "../assets/check-square.svg";
import squareIcon from "../assets/square.svg";
import downloadIcon from "../assets/download.svg";

export default function TripPackingListDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const saved = useMemo(
    () => readTripPackingLists().find((list) => list.id === id),
    [id],
  );
  const [list, setList] = useState<SavedTripPackingList | null>(saved ?? null);

  if (!list) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        <button
          onClick={() => navigate("/trip-planner/saved")}
          className="btn-xp text-xs"
        >
          Back to Saved Lists
        </button>
        <div className="xp-card p-8 text-center text-xp-muted">
          Packing list not found.
        </div>
      </div>
    );
  }

  const currentList = list;

  function updateList(next: SavedTripPackingList) {
    setList(next);
    upsertTripPackingList(next);
  }

  function togglePacked(itemId: string) {
    const next: SavedTripPackingList = {
      ...currentList,
      items: currentList.items.map((item) =>
        item.id === itemId ? { ...item, packed: !item.packed } : item,
      ),
    };
    updateList(next);
  }

  const packedCount = currentList.items.filter((item) => item.packed).length;

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">{currentList.name}</h1>
        <button
          onClick={() => navigate("/trip-planner/saved")}
          className="btn-xp text-xs"
        >
          Back to Saved Lists
        </button>
      </div>

      <div className="xp-card p-3 space-y-2">
        <p className="text-xs text-xp-muted">
          {new Date(currentList.startDate).toLocaleDateString()} to{" "}
          {new Date(currentList.endDate).toLocaleDateString()}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() =>
              downloadTripPackingList(currentList.name, currentList.items)
            }
            className="btn-xp !px-3 !py-1 text-xs flex items-center gap-1.5"
          >
            <img src={downloadIcon} alt="" className="w-3 h-3" />
            Export TXT
          </button>
          <button
            onClick={() => {
              const next: SavedTripPackingList = {
                ...currentList,
                items: currentList.items.map((item) => ({
                  ...item,
                  packed: false,
                })),
              };
              updateList(next);
            }}
            className="btn-xp !px-3 !py-1 text-xs"
          >
            Clear Packed Status
          </button>
          <button
            onClick={() => {
              if (!window.confirm("Delete this packing list?")) return;
              deleteTripPackingList(currentList.id);
              navigate("/trip-planner/saved");
            }}
            className="btn-xp !px-3 !py-1 text-xs text-red-600 font-bold"
          >
            Delete List
          </button>
        </div>
      </div>

      <div className="xp-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-xp-muted">
            Packing Checklist
          </h2>
          <p className="text-xs text-xp-muted">
            {packedCount} of {currentList.items.length} packed
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {currentList.items.map((item) => (
            <button
              key={item.id}
              onClick={() => togglePacked(item.id)}
              className={`xp-card p-2 flex items-center gap-2 text-left transition-all ${
                item.packed
                  ? "bg-[#dff0df] dark:bg-[#1e3a28]"
                  : "hover:bg-xp-silver"
              }`}
            >
              <span className="shrink-0 text-xp-blue">
                <img
                  src={item.packed ? checkSquareIcon : squareIcon}
                  alt=""
                  className="w-3 h-3"
                />
              </span>
              <div className="w-8 h-8 border border-[#aca899] rounded overflow-hidden bg-xp-silver shrink-0">
                {item.image_data ? (
                  <img
                    src={item.image_data}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[9px] text-xp-muted">
                    IMG
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-bold truncate ${item.packed ? "line-through text-xp-muted" : ""}`}
                >
                  {item.name}
                </p>
                <p className="text-[10px] text-xp-muted">{item.category}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
