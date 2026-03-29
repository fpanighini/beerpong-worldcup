import { CUP_POSITIONS } from '../../utils/cupLayout';

/**
 * Visual 6-cup triangle layout.
 * @param {object} cups - Cup states {0: {sunk, sunk_by}, 1: {...}, ...}
 * @param {function} onCupTap - Called with (cupIndex) when a cup is tapped (admin mode)
 * @param {boolean} interactive - Whether cups are tappable
 * @param {boolean} flipped - Invert triangle (for opponent's side)
 * @param {number|null} activeCup - Currently selected cup (highlighted)
 */
export default function CupLayout({ cups = {}, onCupTap, interactive = false, flipped = false, activeCup = null }) {
  const rows = [
    [0],       // Row 0: 1 cup
    [1, 2],    // Row 1: 2 cups
    [3, 4, 5], // Row 2: 3 cups
  ];

  const displayRows = flipped ? [...rows].reverse() : rows;

  return (
    <div className={`cup-layout ${flipped ? 'cup-layout-flipped' : ''}`}>
      {displayRows.map((row, rowIdx) => (
        <div key={rowIdx} className="cup-row">
          {row.map((cupIdx) => {
            const cup = cups[cupIdx];
            const isSunk = cup?.sunk;
            const isActive = activeCup === cupIdx;

            return (
              <button
                key={cupIdx}
                className={`cup ${isSunk ? 'cup-sunk' : ''} ${isActive ? 'cup-active' : ''}`}
                disabled={!interactive || isSunk}
                onClick={() => onCupTap?.(cupIdx)}
                title={isSunk ? `Sunk by ${cup.sunk_by || '?'}` : `Cup ${CUP_POSITIONS[cupIdx].label}`}
              >
                {isSunk ? '×' : CUP_POSITIONS[cupIdx].label}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
