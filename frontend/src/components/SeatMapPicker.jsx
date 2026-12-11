import { useMemo, useState } from 'react';

const CINEMA_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const CINEMA_COLS = 12; // Split into 6 | aisle | 6

const STADIUM_STANDS = [
  { id: 'N', name: 'North Stand', subtitle: 'Lower Bowl', accent: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300' },
  { id: 'S', name: 'South Stand', subtitle: 'VIP Pavilion', accent: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  { id: 'E', name: 'East Stand', subtitle: 'Club Tier', accent: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  { id: 'W', name: 'West Stand', subtitle: 'Upper Bowl', accent: 'border-sky-500/40 bg-sky-500/10 text-sky-300' },
];

const STADIUM_ROWS = ['A', 'B', 'C', 'D', 'E'];
const STADIUM_COLS = 10;

export default function SeatMapPicker({
  venueType,
  seatsAvailable,
  occupiedSeats = [],
  selectedSeats,
  onChangeSeats,
  maxSelectable = 10,
}) {
  const isStadium = venueType === 'stadium_arena';
  const [activeStand, setActiveStand] = useState('N');

  const maxAllowed = Math.min(seatsAvailable, maxSelectable);

  // Deterministic sample of "already sold" seats if seatsAvailable is very low
  const soldSet = useMemo(() => {
    const set = new Set(occupiedSeats);
    const totalShown = isStadium
      ? STADIUM_ROWS.length * STADIUM_COLS
      : CINEMA_ROWS.length * CINEMA_COLS;
    const availableInView = Math.min(totalShown, seatsAvailable);
    const soldCount = Math.max(0, totalShown - availableInView);

    if (isStadium) {
      for (let i = 0; i < soldCount; i += 1) {
        const r = STADIUM_ROWS[Math.floor(i / STADIUM_COLS)];
        const c = (i % STADIUM_COLS) + 1;
        set.add(`${activeStand}-${r}${c}`);
      }
    } else {
      for (let i = 0; i < soldCount; i += 1) {
        const r = CINEMA_ROWS[Math.floor(i / CINEMA_COLS)];
        const c = (i % CINEMA_COLS) + 1;
        set.add(`${r}${c}`);
      }
    }
    return set;
  }, [isStadium, seatsAvailable, activeStand, occupiedSeats]);

  const toggleSeat = (seatId) => {
    if (soldSet.has(seatId)) return;

    if (selectedSeats.includes(seatId)) {
      onChangeSeats(selectedSeats.filter((s) => s !== seatId));
    } else if (selectedSeats.length < maxAllowed) {
      onChangeSeats([...selectedSeats, seatId]);
    }
  };

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-emerald-500/60 bg-emerald-500/10" />
            Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-indigo-600" />
            Selected
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-slate-800" />
            Sold
          </span>
        </div>
        <span className="text-[11px] text-slate-500">Max {maxAllowed} seats/booking</span>
      </div>

      {isStadium ? (
        /* Stadium Bowl + Stand Seat Picker */
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Stadium Stand
            </p>
            <div className="grid grid-cols-3 items-center gap-2">
              <div />
              <button
                type="button"
                onClick={() => setActiveStand('N')}
                className={`rounded-xl border px-3 py-2 text-center text-xs font-semibold transition cursor-pointer ${
                  activeStand === 'N'
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow'
                    : STADIUM_STANDS[0].accent
                }`}
              >
                <div>North Stand</div>
                <div className="text-[10px] opacity-80">Lower Bowl</div>
              </button>
              <div />

              <button
                type="button"
                onClick={() => setActiveStand('W')}
                className={`rounded-xl border px-2 py-4 text-center text-xs font-semibold transition cursor-pointer ${
                  activeStand === 'W'
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow'
                    : STADIUM_STANDS[3].accent
                }`}
              >
                <div>West</div>
                <div className="text-[10px] opacity-80">Upper</div>
              </button>

              <div className="flex h-16 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-950/40 text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Arena / Pitch
              </div>

              <button
                type="button"
                onClick={() => setActiveStand('E')}
                className={`rounded-xl border px-2 py-4 text-center text-xs font-semibold transition cursor-pointer ${
                  activeStand === 'E'
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow'
                    : STADIUM_STANDS[2].accent
                }`}
              >
                <div>East</div>
                <div className="text-[10px] opacity-80">Club</div>
              </button>

              <div />
              <button
                type="button"
                onClick={() => setActiveStand('S')}
                className={`rounded-xl border px-3 py-2 text-center text-xs font-semibold transition cursor-pointer ${
                  activeStand === 'S'
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow'
                    : STADIUM_STANDS[1].accent
                }`}
              >
                <div>South Stand</div>
                <div className="text-[10px] opacity-80">VIP Pavilion</div>
              </button>
              <div />
            </div>
          </div>

          {/* Stand Block Seat Grid */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <p className="mb-3 text-center text-xs font-medium text-slate-300">
              {STADIUM_STANDS.find((s) => s.id === activeStand)?.name} — Pick Your Seats
            </p>
            <div className="space-y-1.5 overflow-x-auto">
              {STADIUM_ROWS.map((row) => (
                <div key={row} className="flex items-center justify-center gap-1.5">
                  <span className="w-5 text-right font-mono text-[11px] text-slate-500">{row}</span>
                  {Array.from({ length: STADIUM_COLS }, (_, idx) => {
                    const seatId = `${activeStand}-${row}${idx + 1}`;
                    const isSold = soldSet.has(seatId);
                    const isSelected = selectedSeats.includes(seatId);

                    return (
                      <button
                        key={seatId}
                        type="button"
                        disabled={isSold}
                        onClick={() => toggleSeat(seatId)}
                        title={seatId}
                        className={`h-7 w-7 rounded text-[10px] font-semibold transition ${
                          isSold
                            ? 'cursor-not-allowed bg-slate-800/80 text-slate-600'
                            : isSelected
                              ? 'bg-indigo-600 text-white shadow-sm cursor-pointer'
                              : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Cinema / Hall BookMyShow-style Seat Map */
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          {/* Curved Screen */}
          <div className="mb-5 flex flex-col items-center">
            <div className="h-2 w-3/4 rounded-t-full bg-gradient-to-r from-indigo-500/30 via-indigo-400 to-indigo-500/30 shadow-[0_4px_15px_rgba(99,102,241,0.4)]" />
            <span className="mt-1.5 text-[10px] font-medium uppercase tracking-widest text-slate-500">
              All eyes this way please — Screen / Stage
            </span>
          </div>

          <div className="space-y-1.5 overflow-x-auto">
            {CINEMA_ROWS.map((row) => (
              <div key={row} className="flex items-center justify-center gap-1.5">
                <span className="w-4 text-right font-mono text-[11px] text-slate-500">{row}</span>
                {Array.from({ length: CINEMA_COLS }, (_, idx) => {
                  const col = idx + 1;
                  const seatId = `${row}${col}`;
                  const isSold = soldSet.has(seatId);
                  const isSelected = selectedSeats.includes(seatId);

                  return (
                    <div key={seatId} className="flex items-center">
                      {col === 7 && <div className="w-4" />}
                      <button
                        type="button"
                        disabled={isSold}
                        onClick={() => toggleSeat(seatId)}
                        title={seatId}
                        className={`h-6 w-6 rounded text-[10px] font-semibold transition ${
                          isSold
                            ? 'cursor-not-allowed bg-slate-800/80 text-slate-600'
                            : isSelected
                              ? 'bg-indigo-600 text-white shadow-sm cursor-pointer'
                              : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                        }`}
                      >
                        {col}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected Seats Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs">
        <span className="text-slate-400">
          Selected Seats:{' '}
          <strong className="text-white">
            {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None (tap seats above)'}
          </strong>
        </span>
        <span className="font-semibold text-indigo-400">{selectedSeats.length} selected</span>
      </div>
    </div>
  );
}
