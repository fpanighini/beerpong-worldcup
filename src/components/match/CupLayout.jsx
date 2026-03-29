import { CUP_POSITIONS, FORMATIONS } from '../../utils/cupLayout';

/**
 * Visual cup layout. Supports triangle (default) and rerack formations.
 * Only shows unsunk cups in their formation positions.
 */
export default function CupLayout({ cups = {}, onCupTap, interactive = false, flipped = false, activeCup = null, formation = null }) {
  // Default triangle rows
  let rows = [
    [0],       // Row 0: 1 cup
    [1, 2],    // Row 1: 2 cups
    [3, 4, 5], // Row 2: 3 cups
  ];

  // If a rerack formation is applied, remap remaining cups to formation positions
  if (formation && FORMATIONS[formation]) {
    const formationDef = FORMATIONS[formation];
    const unsunkIndices = Object.entries(cups)
      .filter(([, c]) => !c?.sunk)
      .map(([i]) => Number(i));

    // Build rows from formation positions
    const rowMap = {};
    formationDef.positions.forEach((pos, i) => {
      const row = Math.round(pos.row);
      if (!rowMap[row]) rowMap[row] = [];
      // Map formation slot to actual cup index
      rowMap[row].push(unsunkIndices[i] !== undefined ? unsunkIndices[i] : -1);
    });

    const sunkIndices = Object.entries(cups)
      .filter(([, c]) => c?.sunk)
      .map(([i]) => Number(i));

    // Build new rows: formation rows for unsunk, then sunk cups hidden
    rows = Object.keys(rowMap).sort((a, b) => a - b).map(r => rowMap[r].filter(i => i >= 0));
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

            if (isSunk && formation) return null; // Hide sunk cups in rerack view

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
