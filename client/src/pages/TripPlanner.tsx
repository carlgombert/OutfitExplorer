import { useNavigate } from "react-router-dom";

export default function TripPlanner() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">Trip Planner</h1>
        <button
          onClick={() => navigate("/calendar")}
          className="btn-xp text-xs"
        >
          Back to Calendar
        </button>
      </div>

      <div className="xp-card p-4 space-y-2">
        <p className="text-sm text-xp-muted">
          Plan your trip outfits and generate a packing list.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          onClick={() => navigate("/trip-planner/saved")}
          className="xp-card p-5 text-left space-y-2 hover:bg-xp-silver transition-colors"
        >
          <h2 className="text-sm font-bold uppercase text-xp-muted tracking-wider">
            View Saved Packing Lists
          </h2>
          <p className="text-sm">
            Open and manage previously generated trip packing lists.
          </p>
        </button>

        <button
          onClick={() => navigate("/trip-planner/new")}
          className="xp-card p-5 text-left space-y-2 hover:bg-xp-silver transition-colors"
        >
          <h2 className="text-sm font-bold uppercase text-xp-muted tracking-wider">
            Create New Trip Plan
          </h2>
          <p className="text-sm">
            Choose your trip dates, review included outfits, and generate a new
            packing list.
          </p>
        </button>
      </div>
    </div>
  );
}
