import React from 'react';

const BULB_STYLES = [
  'bg-amber-400 shadow-[0_0_8px_2px_rgba(251,191,36,0.9)]',
  'bg-red-500 shadow-[0_0_8px_2px_rgba(239,68,68,0.9)] [animation-delay:0.35s]',
  'bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.9)] [animation-delay:0.7s]',
  'bg-amber-300 shadow-[0_0_8px_2px_rgba(252,211,77,0.9)] [animation-delay:1.05s]',
  'bg-rose-400 shadow-[0_0_8px_2px_rgba(251,113,133,0.9)] [animation-delay:1.4s]',
  'bg-green-400 shadow-[0_0_8px_2px_rgba(74,222,128,0.9)] [animation-delay:1.75s]',
];

export function FairyLightsGarland() {
  const bulbs = Array.from({ length: 24 }, (_, idx) => ({
    id: idx,
    styleClass: BULB_STYLES[idx % BULB_STYLES.length],
  }));

  return (
    <div
      aria-hidden="true"
      className="w-full overflow-hidden h-5 bg-gradient-to-b from-emerald-950/90 to-emerald-900/85 border-b border-amber-300/40 flex items-center justify-around px-2 select-none"
    >
      {bulbs.map((b) => (
        <span
          key={b.id}
          className={`animate-twinkle inline-block w-2.5 h-2.5 rounded-full shrink-0 ${b.styleClass}`}
        />
      ))}
    </div>
  );
}
