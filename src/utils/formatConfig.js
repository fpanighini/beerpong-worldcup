/**
 * Tournament format definitions and helpers.
 */

export const FORMATS = {
  groups_knockout: {
    label: '2 Groups + Knockout',
    phases: ['setup', 'ceremony', 'group_stage', 'knockout', 'finished'],
    hasGroups: true,
    hasKnockout: true,
    minTeams: 4,
    fixturesLabel: 'Groups & Fixtures',
  },
  single_elimination: {
    label: 'Single Elimination',
    phases: ['setup', 'ceremony', 'knockout', 'finished'],
    hasGroups: false,
    hasKnockout: true,
    minTeams: 2,
    fixturesLabel: 'Bracket Seeding',
  },
  round_robin: {
    label: 'Round Robin',
    phases: ['setup', 'ceremony', 'round_robin', 'finished'],
    hasGroups: false,
    hasKnockout: false,
    minTeams: 2,
    fixturesLabel: 'Fixtures',
  },
};

export const PHASE_LABELS = {
  setup: 'Setup',
  ceremony: 'Ceremony',
  group_stage: 'Group Stage',
  knockout: 'Knockout',
  round_robin: 'Round Robin',
  finished: 'Finished',
};

/**
 * Get the phase array for a given format.
 */
export function getPhasesForFormat(format) {
  return FORMATS[format]?.phases || FORMATS.groups_knockout.phases;
}

/**
 * Get the next phase for a given format and current phase.
 * Returns null if already at the last phase.
 */
export function getNextPhase(format, currentPhase) {
  const phases = getPhasesForFormat(format);
  const idx = phases.indexOf(currentPhase);
  if (idx === -1 || idx >= phases.length - 1) return null;
  return phases[idx + 1];
}

/**
 * Get the format config object, defaulting to groups_knockout.
 */
export function getFormatConfig(format) {
  return FORMATS[format] || FORMATS.groups_knockout;
}
