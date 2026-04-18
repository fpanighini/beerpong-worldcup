// Cup positions in the 6-cup triangle
// Visual layout:      0
//                    1   2
//                   3  4  5
export const CUP_POSITIONS = [
  { row: 0, col: 0, label: '1' },
  { row: 1, col: 0, label: '2' },
  { row: 1, col: 1, label: '3' },
  { row: 2, col: 0, label: '4' },
  { row: 2, col: 1, label: '5' },
  { row: 2, col: 2, label: '6' },
];

export const NUM_CUPS = 6;

// Re-rack formations
export const FORMATIONS = {
  triangle_6: {
    name: 'Full Triangle',
    cups: 6,
    positions: [
      { row: 0, col: 0 },
      { row: 1, col: 0 }, { row: 1, col: 1 },
      { row: 2, col: 0 }, { row: 2, col: 1 }, { row: 2, col: 2 },
    ],
  },
  triangle_3: {
    name: 'Triangle',
    cups: 3,
    positions: [
      { row: 0, col: 0 },
      { row: 1, col: 0 }, { row: 1, col: 1 },
    ],
  },
  inverted_triangle_3: {
    name: 'Inverted Triangle',
    cups: 3,
    positions: [
      { row: 0, col: 0 }, { row: 0, col: 1 },
      { row: 1, col: 0.5 },
    ],
  },
  inverted_triangle_6: {
    name: 'Inverted Triangle (6)',
    cups: 6,
    positions: [
      { row: 0, col: 0 }, { row: 0, col: 1 }, { row: 0, col: 2 },
      { row: 1, col: 0.5 }, { row: 1, col: 1.5 },
      { row: 2, col: 1 },
    ],
  },
  diamond: {
    name: 'Diamond',
    cups: 4,
    positions: [
      { row: 0, col: 0 },
      { row: 1, col: -0.5 }, { row: 1, col: 0.5 },
      { row: 2, col: 0 },
    ],
  },
  square: {
    name: 'Square',
    cups: 4,
    positions: [
      { row: 0, col: 0 }, { row: 0, col: 1 },
      { row: 1, col: 0 }, { row: 1, col: 1 },
    ],
  },
  line: {
    name: 'Line',
    cups: 3,
    positions: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
    ],
  },
  single: {
    name: 'Single',
    cups: 1,
    positions: [
      { row: 0, col: 0 },
    ],
  },
  line_2: {
    name: 'Line (2)',
    cups: 2,
    positions: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
    ],
  },
};

/**
 * Get available formations for a given number of remaining cups.
 */
export function getAvailableFormations(remainingCups) {
  return Object.entries(FORMATIONS)
    .filter(([, f]) => f.cups === remainingCups)
    .map(([key, f]) => ({ key, ...f }));
}

/**
 * Initialize cups for a match (all 6 unsunk).
 */
export function initCups() {
  const cups = {};
  for (let i = 0; i < NUM_CUPS; i++) {
    cups[i] = {
      sunk: false,
      sunk_by: null,
      sunk_at: null,
    };
  }
  return cups;
}

/**
 * Count remaining (unsunk) cups.
 */
export function countRemaining(cups) {
  if (!cups) return NUM_CUPS;
  return Object.values(cups).filter((c) => !c.sunk).length;
}
