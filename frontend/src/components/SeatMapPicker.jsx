import { useMemo, useState } from 'react';

const CINEMA_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const CINEMA_COLS = 12;

const STADIUM_STANDS = [
  { id: 'N', name: 'North Stand', tier: 'Lower Bowl' },
  { id: 'S', name: 'South Stand', tier: 'VIP Pavilion' },
  { id: 'E', name: 'East Stand', tier: 'Club Tier' },
  { id: 'W', name: 'West Stand', tier: 'Upper Bowl' },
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
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900" />
            Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-rose-600" />
            Selected
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800" />
            Booked / Locked
          </span>
        </div>
        <span className="tabular-nums">Max {maxAllowed} per order</span>
      </div>

      {isStadium ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Select Stand
            </p>
            <div className="grid grid-cols-3 items-center gap-2">
              <div />
              <button
                type="button"
                onClick={() => setActiveStand('N')}
                className={`rounded-md border px-3 py-2 text-center text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activeStand === 'N'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>North Stand</div>
                <div className="text-[10px] opacity-75">Lower Bowl</div>
              </button>
              <div />

              <button
                type="button"
                onClick={() => setActiveStand('W')}
                className={`rounded-md border px-2 py-4 text-center text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activeStand === 'W'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>West</div>
                <div className="text-[10px] opacity-75">Upper</div>
              </button>

              <div className="flex h-14 items-center justify-center rounded-md border border-zinc-200 bg-zinc-100 text-[10px] font-semibold uppercase tracking-widest text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                Arena / Pitch
              </div>

              <button
                type="button"
                onClick={() => setActiveStand('E')}
                className={`rounded-md border px-2 py-4 text-center text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activeStand === 'E'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>East</div>
                <div className="text-[10px] opacity-75">Club</div>
              </button>

              <div />
              <button
                type="button"
                onClick={() => setActiveStand('S')}
                className={`rounded-md border px-3 py-2 text-center text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activeStand === 'S'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>South Stand</div>
                <div className="text-[10px] opacity-75">VIP Pavilion</div>
              </button>
              <div />
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="mb-3 text-center text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {STADIUM_STANDS.find((s) => s.id === activeStand)?.name} — Choose seats
            </p>
            <div className="space-y-1.5 overflow-x-auto pb-1">
              {STADIUM_ROWS.map((row) => (
                <div key={row} className="flex items-center justify-center gap-1.5">
                  <span className="w-5 text-right font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                    {row}
                  </span>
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
                        className={`h-7 w-7 rounded border text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                          isSold
                            ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-300 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-600'
                            : isSelected
                              ? 'border-rose-600 bg-rose-600 text-white cursor-pointer'
                              : 'border-zinc-300 bg-white text-zinc-700 hover:border-rose-500 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-rose-500 dark:hover:text-rose-400 cursor-pointer'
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
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-5 flex flex-col items-center">
            <div className="h-1.5 w-2/3 rounded-t-full bg-zinc-300 dark:bg-zinc-700" />
            <span className="mt-1.5 text-[10px] font-medium uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
              Screen / Stage
            </span>
          </div>

          <div className="space-y-1.5 overflow-x-auto pb-1">
            {CINEMA_ROWS.map((row) => (
              <div key={row} className="flex items-center justify-center gap-1.5">
                <span className="w-4 text-right font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                  {row}
                </span>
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
                        className={`h-6 w-6 rounded border text-[10px] font-medium tabular-nums transition-colors duration-150 ${
                          isSold
                            ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-300 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-600'
                            : isSelected
                              ? 'border-rose-600 bg-rose-600 text-white cursor-pointer'
                              : 'border-zinc-300 bg-white text-zinc-700 hover:border-rose-500 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-rose-500 dark:hover:text-rose-400 cursor-pointer'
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
    </div>
  );
}
