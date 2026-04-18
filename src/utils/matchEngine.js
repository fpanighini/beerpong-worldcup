import { update, get, serverTimestamp } from 'firebase/database';
import { beerpongRef } from '../config/firebase';
import { initCups, countRemaining, NUM_CUPS } from './cupLayout';

/**
 * Start a match: initialize cups, set status to live, start timer (group stage).
 */
export async function startMatch(matchId, timerMinutes = null) {
  const updates = {
    [`matches/${matchId}/status`]: 'live',
    [`matches/${matchId}/cups/team1`]: initCups(),
    [`matches/${matchId}/cups/team2`]: initCups(),
    [`matches/${matchId}/score`]: { team1: 0, team2: 0 },
    [`matches/${matchId}/events`]: null,
    [`matches/${matchId}/player_stats`]: null,
    [`matches/${matchId}/rerack`]: null,
    [`matches/${matchId}/started_at`]: Date.now(),
  };

  if (timerMinutes) {
    updates[`matches/${matchId}/timer`] = {
      duration_ms: timerMinutes * 60 * 1000,
      start: Date.now(),
      remaining_ms: null,
      paused: false,
    };
  }

  await update(beerpongRef(''), updates);
}

/**
 * Sink a cup: mark as sunk, update score and player stats.
 * Returns true if match should auto-end (all cups on one side sunk).
 */
export async function sinkCup(matchId, side, cupIndex, playerId) {
  const matchSnap = await get(beerpongRef(`matches/${matchId}`));
  const match = matchSnap.val();
  if (!match) throw new Error('Match not found');

  const attackingSide = side; // the side whose cup was sunk (defending side's cups)
  // When team2 attacks, they sink team1's cups → team2 scores
  const scoringSide = attackingSide === 'team1' ? 'team2' : 'team1';

  const events = match.events ? Object.values(match.events) : [];
  const newEvent = {
    type: 'cup_sunk',
    cup_side: attackingSide,
    cup_index: cupIndex,
    player_id: playerId,
    scoring_side: scoringSide,
    timestamp: Date.now(),
  };

  const playerCups = match.player_stats?.[playerId]?.cups_scored || 0;

  // Mark the cup as sunk first
  const cups = { ...match.cups };
  if (!cups[attackingSide]) cups[attackingSide] = {};
  cups[attackingSide] = { ...cups[attackingSide], [cupIndex]: { sunk: true, sunk_by: playerId, sunk_at: Date.now() } };

  // Derive score from cup state (avoids race conditions with undo)
  const newScore = {
    team1: NUM_CUPS - countRemaining(cups.team2),
    team2: NUM_CUPS - countRemaining(cups.team1),
  };

  const updates = {
    [`matches/${matchId}/cups/${attackingSide}/${cupIndex}/sunk`]: true,
    [`matches/${matchId}/cups/${attackingSide}/${cupIndex}/sunk_by`]: playerId,
    [`matches/${matchId}/cups/${attackingSide}/${cupIndex}/sunk_at`]: Date.now(),
    [`matches/${matchId}/score`]: newScore,
    [`matches/${matchId}/player_stats/${playerId}/cups_scored`]: playerCups + 1,
    [`matches/${matchId}/events/${events.length}`]: newEvent,
  };

  await update(beerpongRef(''), updates);

  // Check if all cups on this side are sunk
  return countRemaining(cups[attackingSide]) === 0;
}

/**
 * Undo the last cup_sunk event.
 */
export async function undoLastCup(matchId) {
  const matchSnap = await get(beerpongRef(`matches/${matchId}`));
  const match = matchSnap.val();
  if (!match) throw new Error('Match not found');

  const events = match.events ? Object.values(match.events) : [];
  // Find last cup_sunk event
  let lastSunkIndex = -1;
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].type === 'cup_sunk') {
      lastSunkIndex = i;
      break;
    }
  }

  if (lastSunkIndex === -1) return; // nothing to undo

  const event = events[lastSunkIndex];
  const playerCups = match.player_stats?.[event.player_id]?.cups_scored || 0;

  // Unsink the cup and derive score from cup state (avoids race conditions)
  const cups = { ...match.cups };
  if (cups[event.cup_side]) {
    cups[event.cup_side] = { ...cups[event.cup_side], [event.cup_index]: { sunk: false, sunk_by: null, sunk_at: null } };
  }
  const newScore = {
    team1: NUM_CUPS - countRemaining(cups.team2),
    team2: NUM_CUPS - countRemaining(cups.team1),
  };

  const updates = {
    [`matches/${matchId}/cups/${event.cup_side}/${event.cup_index}/sunk`]: false,
    [`matches/${matchId}/cups/${event.cup_side}/${event.cup_index}/sunk_by`]: null,
    [`matches/${matchId}/cups/${event.cup_side}/${event.cup_index}/sunk_at`]: null,
    [`matches/${matchId}/score`]: newScore,
    [`matches/${matchId}/player_stats/${event.player_id}/cups_scored`]: Math.max(0, playerCups - 1),
    [`matches/${matchId}/events/${lastSunkIndex}/type`]: 'cup_unsunk_undo',
  };

  await update(beerpongRef(''), updates);
}

/**
 * Apply a re-rack formation.
 */
export async function applyRerack(matchId, side, formationKey) {
  // Read current cups to snapshot which cup indices map to which formation slot
  const cupsSnap = await get(beerpongRef(`matches/${matchId}/cups/${side}`));
  const cups = cupsSnap.val() || {};
  const unsunkIndices = Object.entries(cups)
    .filter(([, c]) => !c?.sunk)
    .map(([i]) => Number(i));

  // cupMap: { formationSlot: cupIndex } — locks each cup to its position
  const cupMap = {};
  unsunkIndices.forEach((cupIdx, slot) => {
    cupMap[slot] = cupIdx;
  });

  const updates = {
    [`matches/${matchId}/rerack/${side}`]: {
      formation: formationKey,
      cupMap,
      applied_at: Date.now(),
    },
  };
  await update(beerpongRef(''), updates);
}

/**
 * End a match. Determine winner from score.
 */
export async function endMatch(matchId) {
  const matchSnap = await get(beerpongRef(`matches/${matchId}`));
  const match = matchSnap.val();
  if (!match) throw new Error('Match not found');

  const s1 = match.score?.team1 || 0;
  const s2 = match.score?.team2 || 0;

  let winner_id = null;
  if (s1 > s2) winner_id = match.team1_id;
  else if (s2 > s1) winner_id = match.team2_id;
  // null = draw

  const updates = {
    [`matches/${matchId}/status`]: 'finished',
    [`matches/${matchId}/winner_id`]: winner_id,
    [`matches/${matchId}/finished_at`]: Date.now(),
    [`matches/${matchId}/timer/paused`]: true,
  };

  await update(beerpongRef(''), updates);
}

/**
 * Retroactive entry: set final score and player stats without cup layout.
 */
export async function retroactiveEntry(matchId, score, playerStats) {
  let winner_id = null;
  const matchSnap = await get(beerpongRef(`matches/${matchId}`));
  const match = matchSnap.val();

  if (score.team1 > score.team2) winner_id = match?.team1_id || null;
  else if (score.team2 > score.team1) winner_id = match?.team2_id || null;

  const updates = {
    [`matches/${matchId}/score`]: score,
    [`matches/${matchId}/player_stats`]: playerStats || null,
    [`matches/${matchId}/status`]: 'finished',
    [`matches/${matchId}/winner_id`]: winner_id,
    [`matches/${matchId}/entered_retroactively`]: true,
    [`matches/${matchId}/finished_at`]: Date.now(),
  };

  await update(beerpongRef(''), updates);
}

/**
 * Pause the timer.
 */
export async function pauseTimer(matchId) {
  const matchSnap = await get(beerpongRef(`matches/${matchId}/timer`));
  const timer = matchSnap.val();
  if (!timer || timer.paused) return;

  const elapsed = Date.now() - timer.start;
  const remaining = Math.max(0, timer.duration_ms - elapsed);

  await update(beerpongRef(`matches/${matchId}/timer`), {
    paused: true,
    remaining_ms: remaining,
  });
}

/**
 * Resume the timer.
 */
export async function resumeTimer(matchId) {
  const matchSnap = await get(beerpongRef(`matches/${matchId}/timer`));
  const timer = matchSnap.val();
  if (!timer || !timer.paused) return;

  await update(beerpongRef(`matches/${matchId}/timer`), {
    start: Date.now(),
    duration_ms: timer.remaining_ms || 0,
    remaining_ms: null,
    paused: false,
  });
}
