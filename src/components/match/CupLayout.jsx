import { CUP_POSITIONS, FORMATIONS } from '../../utils/cupLayout';

/**
 * Visual cup layout. Supports triangle (default) and rerack formations.
 * Only shows unsunk cups in their formation positions.
 */
export default function CupLayout({ cups: rawCups, onCupTap, interactive = false, flipped = false, activeCup = null, formation = null, cupMap = null }) {
  // Normalize cups: ensure it's always an object with keys 0-5
  const cups = {};
  for (let i = 0; i < 6; i++) {
    const c = rawCups?.[i];
    cups[i] = c || { sunk: false, sunk_by: null, sunk_at: null };
  }
  // Default triangle rows
  let rows = [
    [0],       // Row 0: 1 cup
    [1, 2],    // Row 1: 2 cups
    [3, 4, 5], // Row 2: 3 cups
  ];

  // If a rerack formation is applied, use stored cupMap to keep cups in fixed positions
  if (formation && FORMATIONS[formation]) {
    const formationDef = FORMATIONS[formation];

    // Use stored cupMap if available, otherwise fall back to dynamic mapping
    let slotToCup;
    if (cupMap) {
      slotToCup = {};
      Object.entries(cupMap).forEach(([slot, cupIdx]) => {
        slotToCup[Number(slot)] = Number(cupIdx);
      });
    } else {
      // No cupMap stored — map unsunk cups to formation slots dynamically
      const unsunkIndices = Object.entries(cups)
        .filter(([, c]) => !c?.sunk)
        .map(([i]) => Number(i));

      // If all cups are sunk, skip formation and use default triangle
      if (unsunkIndices.length === 0) {
        // Fall through to default rows — all cups render as sunk in triangle
      } else {
        slotToCup = {};
        unsunkIndices.forEach((cupIdx, slot) => {
          slotToCup[slot] = cupIdx;
        });
      }
    }

    // Only apply formation layout if we have a valid mapping
    if (slotToCup) {
      const rowMap = {};
      formationDef.positions.forEach((pos, i) => {
        const row = Math.round(pos.row);
        if (!rowMap[row]) rowMap[row] = [];
        const cupIdx = slotToCup[i];
        if (cupIdx !== undefined) rowMap[row].push(cupIdx);
      });
      rows = Object.keys(rowMap).sort((a, b) => a - b).map(r => rowMap[r]);
    }
  }

  const displayRows = flipped ? [...rows].reverse() : rows;

  return (
    <div className={'cup-layout' + (flipped ? ' cup-layout-flipped' : '')}>
      {displayRows.map((row, rowIdx) => (
        <div key={rowIdx} className="cup-row">
          {row.map((cupIdx) => {
            const cup = cups[cupIdx];
            const isSunk = cup?.sunk;
            const isActive = activeCup === cupIdx;

            return (
              <button
                key={cupIdx}
                className={'cup' + (isSunk ? ' cup-sunk' : '') + (isActive ? ' cup-active' : '')}
                disabled={!interactive || isSunk}
                onClick={() => onCupTap?.(cupIdx)}
                title={isSunk ? 'Sunk' : 'Cup ' + (CUP_POSITIONS[cupIdx]?.label || cupIdx)}
              >
                {isSunk ? '×' : (CUP_POSITIONS[cupIdx]?.label || cupIdx + 1)}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
