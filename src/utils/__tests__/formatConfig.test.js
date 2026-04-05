import { describe, it, expect } from 'vitest';
import { FORMATS, PHASE_LABELS, getPhasesForFormat, getNextPhase, getFormatConfig } from '../formatConfig';

describe('FORMATS', () => {
  it('has three format definitions', () => {
    expect(Object.keys(FORMATS)).toHaveLength(3);
    expect(FORMATS.groups_knockout).toBeTruthy();
    expect(FORMATS.single_elimination).toBeTruthy();
    expect(FORMATS.round_robin).toBeTruthy();
  });

  it('each format has required fields', () => {
    for (const format of Object.values(FORMATS)) {
      expect(format.label).toBeTruthy();
      expect(format.phases).toBeInstanceOf(Array);
      expect(format.phases.length).toBeGreaterThan(0);
      expect(typeof format.hasGroups).toBe('boolean');
      expect(typeof format.hasKnockout).toBe('boolean');
      expect(typeof format.minTeams).toBe('number');
    }
  });

  it('all phases start with setup and end with finished', () => {
    for (const format of Object.values(FORMATS)) {
      expect(format.phases[0]).toBe('setup');
      expect(format.phases[format.phases.length - 1]).toBe('finished');
    }
  });
});

describe('getPhasesForFormat', () => {
  it('returns correct phases for each format', () => {
    expect(getPhasesForFormat('groups_knockout')).toContain('group_stage');
    expect(getPhasesForFormat('single_elimination')).not.toContain('group_stage');
    expect(getPhasesForFormat('round_robin')).toContain('round_robin');
  });

  it('defaults to groups_knockout for unknown format', () => {
    expect(getPhasesForFormat('unknown')).toEqual(FORMATS.groups_knockout.phases);
    expect(getPhasesForFormat(null)).toEqual(FORMATS.groups_knockout.phases);
  });
});

describe('getNextPhase', () => {
  it('returns next phase correctly', () => {
    expect(getNextPhase('groups_knockout', 'setup')).toBe('ceremony');
    expect(getNextPhase('groups_knockout', 'ceremony')).toBe('group_stage');
    expect(getNextPhase('single_elimination', 'ceremony')).toBe('knockout');
    expect(getNextPhase('round_robin', 'ceremony')).toBe('round_robin');
  });

  it('returns null at last phase', () => {
    expect(getNextPhase('groups_knockout', 'finished')).toBeNull();
    expect(getNextPhase('round_robin', 'finished')).toBeNull();
  });

  it('returns null for unknown current phase', () => {
    expect(getNextPhase('groups_knockout', 'nonexistent')).toBeNull();
  });
});

describe('getFormatConfig', () => {
  it('returns correct config for known formats', () => {
    expect(getFormatConfig('groups_knockout').hasGroups).toBe(true);
    expect(getFormatConfig('single_elimination').hasGroups).toBe(false);
    expect(getFormatConfig('round_robin').hasKnockout).toBe(false);
  });

  it('defaults to groups_knockout for unknown format', () => {
    expect(getFormatConfig('unknown')).toEqual(FORMATS.groups_knockout);
  });
});
