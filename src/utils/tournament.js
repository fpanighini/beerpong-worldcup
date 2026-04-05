import { beerpongRef } from '../config/firebase';
import { get, update, push, set } from 'firebase/database';

// Fisher-Yates shuffle
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Draw teams from players. Champion pair is pre-set, remaining players shuffled and paired.
 * @param {string[]} playerIds - All player IDs
 * @param {{ player1Id: string, player2Id: string } | null} championPair - Pre-selected pair
 * @returns {Array<{ player1_id: string, player2_id: string, is_champion_pair: boolean }>}
 */
export function drawTeams(playerIds, championPair) {
  const teams = [];

  if (championPair) {
    teams.push({
      player1_id: championPair.player1Id,
      player2_id: championPair.player2Id,
      is_champion_pair: true,
    });
  }

  const remaining = playerIds.filter(
    (id) => !championPair || (id !== championPair.player1Id && id !== championPair.player2Id)
  );
  const shuffled = shuffle(remaining);

  for (let i = 0; i < shuffled.length - 1; i += 2) {
    teams.push({
      player1_id: shuffled[i],
      player2_id: shuffled[i + 1],
      is_champion_pair: false,
    });
  }

  return teams;
}

/**
 * Draw groups. Champions seeded to Group A, rest distributed randomly.
 * @param {Array<{ id: string, is_champion_pair: boolean }>} teams
 * @returns {{ groupA: string[], groupB: string[] }}
 */
export function drawGroups(teams) {
  const championTeam = teams.find((t) => t.is_champion_pair);
  const otherTeams = teams.filter((t) => !t.is_champion_pair);
  const shuffled = shuffle(otherTeams);

  const groupSize = Math.ceil(teams.length / 2);
  const groupA = [];
  const groupB = [];

  if (championTeam) {
    groupA.push(championTeam.id);
  }

  for (const team of shuffled) {
    if (groupA.length < groupSize) {
      groupA.push(team.id);
    } else {
      groupB.push(team.id);
    }
  }

  return { groupA, groupB };
}

/**
 * Generate round-robin fixtures for a group of 4 teams.
 * Standard algorithm: fix team[0], rotate others.
 * @param {string[]} teamIds - Team IDs in this group
 * @param {string} groupId - "groupA" or "groupB"
 * @param {number} startOrder - Starting match order number
 * @returns {Array<object>} Match objects ready for Firebase
 */
export function generateGroupFixtures(teamIds, groupId, startOrder = 1) {
  if (teamIds.length < 2) return [];

  const matches = [];
  const n = teamIds.length;

  // Standard round-robin: n-1 rounds, each round has n/2 matches
  // Fix team[0], rotate the rest
  const fixed = teamIds[0];
  const rotating = teamIds.slice(1);

  for (let round = 0; round < n - 1; round++) {
    const roundMatches = [];

    // First match: fixed vs rotating[0]
    roundMatches.push([fixed, rotating[0]]);

    // Remaining matches pair from ends inward
    for (let i = 1; i <= Math.floor((n - 1) / 2); i++) {
      const home = rotating[i];
      const away = rotating[n - 1 - i - (n % 2 === 0 ? 0 : 1)];
      if (home && away) {
        roundMatches.push([home, away]);
      }
    }

    for (const [team1, team2] of roundMatches) {
      matches.push({
        team1_id: team1,
        team2_id: team2,
        stage: 'group',
        group_id: groupId,
        round: round + 1,
        order: startOrder + matches.length,
        status: 'upcoming',
        score: { team1: 0, team2: 0 },
      });
    }

    // Rotate: last element goes to front
    rotating.unshift(rotating.pop());
  }

  return matches;
}

/**
 * Generate knockout fixtures (semis, 3rd place, final) as placeholders.
 * @param {number} startOrder - Starting match order
 * @returns {Array<object>} Knockout match objects
 */
export function generateKnockoutFixtures(startOrder = 1) {
  return [
    {
      stage: 'semifinal',
      label: 'Semi 1: 1st Group A vs 2nd Group B',
      team1_source: 'groupA_1',
      team2_source: 'groupB_2',
      team1_id: null,
      team2_id: null,
      order: startOrder,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    },
    {
      stage: 'semifinal',
      label: 'Semi 2: 1st Group B vs 2nd Group A',
      team1_source: 'groupB_1',
      team2_source: 'groupA_2',
      team1_id: null,
      team2_id: null,
      order: startOrder + 1,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    },
    {
      stage: 'third_place',
      label: '3rd Place Match',
      team1_source: 'semi1_loser',
      team2_source: 'semi2_loser',
      team1_id: null,
      team2_id: null,
      order: startOrder + 2,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    },
    {
      stage: 'final',
      label: 'Final',
      team1_source: 'semi1_winner',
      team2_source: 'semi2_winner',
      team1_id: null,
      team2_id: null,
      order: startOrder + 3,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    },
  ];
}

/**
 * Calculate group standings from finished matches.
 * @param {Array<object>} matches - Finished group matches
 * @param {string[]} teamIds - All team IDs in this group
 * @returns {Array<object>} Sorted standings
 */
export function calculateStandings(matches, teamIds) {
  const standings = {};

  for (const teamId of teamIds) {
    standings[teamId] = {
      teamId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      cups_for: 0,
      cups_against: 0,
      cup_diff: 0,
      points: 0,
    };
  }

  for (const match of matches) {
    if (match.status !== 'finished') continue;

    const t1 = standings[match.team1_id];
    const t2 = standings[match.team2_id];
    if (!t1 || !t2) continue;

    const s1 = match.score?.team1 || 0;
    const s2 = match.score?.team2 || 0;

    t1.played++;
    t2.played++;
    t1.cups_for += s1;
    t1.cups_against += s2;
    t2.cups_for += s2;
    t2.cups_against += s1;

    if (s1 > s2) {
      t1.won++;
      t1.points += 3;
      t2.lost++;
    } else if (s2 > s1) {
      t2.won++;
      t2.points += 3;
      t1.lost++;
    } else {
      t1.drawn++;
      t2.drawn++;
      t1.points += 1;
      t2.points += 1;
    }
  }

  // Calculate cup difference and sort
  const sorted = Object.values(standings).map((s) => ({
    ...s,
    cup_diff: s.cups_for - s.cups_against,
  }));

  sorted.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.cup_diff !== a.cup_diff) return b.cup_diff - a.cup_diff;
    return b.cups_for - a.cups_for;
  });

  return sorted;
}

/**
 * Write teams to Firebase from draw result.
 */
export async function writeTeamDraw(teams) {
  const updates = {};
  const teamIds = [];

  for (const team of teams) {
    const key = push(beerpongRef('teams')).key;
    teamIds.push(key);
    updates[`teams/${key}`] = {
      ...team,
      name: '',
      group_id: null,
    };
  }

  await update(beerpongRef(''), updates);
  return teamIds;
}

/**
 * Write group assignments to Firebase.
 */
export async function writeGroupDraw(groupA, groupB) {
  const updates = {};

  updates['groups/groupA'] = {
    name: 'Group A',
    team_ids: groupA,
  };
  updates['groups/groupB'] = {
    name: 'Group B',
    team_ids: groupB,
  };

  // Update each team's group_id
  for (const teamId of groupA) {
    updates[`teams/${teamId}/group_id`] = 'groupA';
  }
  for (const teamId of groupB) {
    updates[`teams/${teamId}/group_id`] = 'groupB';
  }

  await update(beerpongRef(''), updates);
}

/**
 * Write fixtures to Firebase.
 */
export async function writeFixtures(matches) {
  const updates = {};

  for (const match of matches) {
    const key = push(beerpongRef('matches')).key;
    updates[`matches/${key}`] = {
      ...match,
      created_at: Date.now(),
    };
  }

  await update(beerpongRef(''), updates);
}

/**
 * Recalculate and write standings for a group.
 */
export async function recalculateAndWriteStandings(groupId, allMatches, teamIds) {
  const groupMatches = allMatches.filter(
    (m) => m.group_id === groupId && m.status === 'finished'
  );
  const standings = calculateStandings(groupMatches, teamIds);
  const standingsObj = {};
  for (const s of standings) {
    standingsObj[s.teamId] = s;
  }
  await set(beerpongRef(`standings/${groupId}`), standingsObj);
  return standings;
}

/**
 * Populate semifinal fixtures with teams from standings.
 * Standings can be Firebase objects or arrays — handles both.
 */
export async function populateKnockoutTeams(standingsData, allMatches) {
  // Convert standings from Firebase object format to sorted arrays
  const toSortedArray = (groupStandings) => {
    if (!groupStandings) return [];
    const arr = Array.isArray(groupStandings) ? groupStandings : Object.values(groupStandings);
    return arr.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.cup_diff !== a.cup_diff) return b.cup_diff - a.cup_diff;
      return b.cups_for - a.cups_for;
    });
  };

  const groupA = toSortedArray(standingsData?.groupA);
  const groupB = toSortedArray(standingsData?.groupB);

  if (groupA.length < 2 || groupB.length < 2) return;

  const updates = {};
  const matchEntries = Object.entries(allMatches || {});

  for (const [matchId, match] of matchEntries) {
    if (match.stage !== 'semifinal') continue;

    if (match.team1_source === 'groupA_1') updates[`matches/${matchId}/team1_id`] = groupA[0].teamId;
    if (match.team1_source === 'groupB_1') updates[`matches/${matchId}/team1_id`] = groupB[0].teamId;
    if (match.team2_source === 'groupB_2') updates[`matches/${matchId}/team2_id`] = groupB[1].teamId;
    if (match.team2_source === 'groupA_2') updates[`matches/${matchId}/team2_id`] = groupA[1].teamId;
  }

  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}

/**
 * After semifinals finish, populate final and 3rd place matches.
 */
export async function populateKnockoutFromSemis(allMatches) {
  const matchEntries = Object.entries(allMatches || {});
  const semis = matchEntries.filter(([, m]) => m.stage === 'semifinal' && m.status === 'finished');

  if (semis.length < 2) return; // Both semis must be finished

  // Sort by order to get semi1 and semi2
  semis.sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const [, semi1] = semis[0];
  const [, semi2] = semis[1];

  if (!semi1.winner_id || !semi2.winner_id) return;

  // Determine losers
  const semi1Loser = semi1.winner_id === semi1.team1_id ? semi1.team2_id : semi1.team1_id;
  const semi2Loser = semi2.winner_id === semi2.team1_id ? semi2.team2_id : semi2.team1_id;

  const updates = {};

  for (const [matchId, match] of matchEntries) {
    if (match.stage === 'final') {
      updates[`matches/${matchId}/team1_id`] = semi1.winner_id;
      updates[`matches/${matchId}/team2_id`] = semi2.winner_id;
    }
    if (match.stage === 'third_place') {
      updates[`matches/${matchId}/team1_id`] = semi1Loser;
      updates[`matches/${matchId}/team2_id`] = semi2Loser;
    }
  }

  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}

/**
 * Check if all group matches are finished.
 */
export function areAllGroupMatchesFinished(allMatches) {
  const groupMatches = Object.values(allMatches || {}).filter((m) => m.stage === 'group');
  return groupMatches.length > 0 && groupMatches.every((m) => m.status === 'finished');
}

/**
 * Check if all round-robin matches are finished.
 */
export function areAllRoundRobinMatchesFinished(allMatches) {
  const rrMatches = Object.values(allMatches || {}).filter((m) => m.stage === 'round_robin');
  return rrMatches.length > 0 && rrMatches.every((m) => m.status === 'finished');
}

/**
 * Generate round-robin fixtures for all teams (no groups).
 * Reuses the same round-robin algorithm as generateGroupFixtures.
 * @param {string[]} teamIds - All team IDs
 * @param {number} startOrder - Starting match order number
 * @returns {Array<object>} Match objects
 */
export function generateRoundRobinFixtures(teamIds, startOrder = 1) {
  if (teamIds.length < 2) return [];

  const matches = [];
  const n = teamIds.length;
  const fixed = teamIds[0];
  const rotating = teamIds.slice(1);

  for (let round = 0; round < n - 1; round++) {
    const roundMatches = [];
    roundMatches.push([fixed, rotating[0]]);

    for (let i = 1; i <= Math.floor((n - 1) / 2); i++) {
      const home = rotating[i];
      const away = rotating[n - 1 - i - (n % 2 === 0 ? 0 : 1)];
      if (home && away) {
        roundMatches.push([home, away]);
      }
    }

    for (const [team1, team2] of roundMatches) {
      matches.push({
        team1_id: team1,
        team2_id: team2,
        stage: 'round_robin',
        group_id: null,
        round: round + 1,
        order: startOrder + matches.length,
        status: 'upcoming',
        score: { team1: 0, team2: 0 },
      });
    }

    rotating.unshift(rotating.pop());
  }

  return matches;
}

/**
 * Generate a single-elimination bracket with teams pre-populated.
 * Standard seeding: 1v(N), 4v(N-3), 2v(N-1), 3v(N-2) etc.
 * @param {string[]} teamIds - Ordered team IDs (index 0 = seed 1)
 * @param {number} startOrder - Starting match order
 * @returns {Array<object>} Match objects
 */
export function generateSingleEliminationBracket(teamIds, startOrder = 1) {
  const n = teamIds.length;
  if (n < 2) return [];

  const matches = [];
  let order = startOrder;

  if (n <= 4) {
    // 2-4 teams: semis + 3rd place + final
    // Pad to 4 with byes if needed
    const seeds = [...teamIds];
    while (seeds.length < 4) seeds.push(null);

    // Semi 1: seed 1 vs seed 4, Semi 2: seed 2 vs seed 3
    const semi1 = {
      stage: 'semifinal',
      label: 'Semi 1',
      team1_id: seeds[0],
      team2_id: seeds[3],
      team1_source: 'seed_1',
      team2_source: 'seed_4',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    };
    const semi2 = {
      stage: 'semifinal',
      label: 'Semi 2',
      team1_id: seeds[1],
      team2_id: seeds[2],
      team1_source: 'seed_2',
      team2_source: 'seed_3',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    };
    matches.push(semi1, semi2);
    matches.push({
      stage: 'third_place',
      label: '3rd Place Match',
      team1_id: null,
      team2_id: null,
      team1_source: 'semi1_loser',
      team2_source: 'semi2_loser',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
    matches.push({
      stage: 'final',
      label: 'Final',
      team1_id: null,
      team2_id: null,
      team1_source: 'semi1_winner',
      team2_source: 'semi2_winner',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
  } else {
    // 5-8 teams: quarters + semis + 3rd place + final
    const seeds = [...teamIds];
    while (seeds.length < 8) seeds.push(null);

    // Standard 8-seed bracket: 1v8, 4v5, 2v7, 3v6
    const qPairs = [
      [seeds[0], seeds[7], 'seed_1', 'seed_8'],
      [seeds[3], seeds[4], 'seed_4', 'seed_5'],
      [seeds[1], seeds[6], 'seed_2', 'seed_7'],
      [seeds[2], seeds[5], 'seed_3', 'seed_6'],
    ];

    for (let i = 0; i < qPairs.length; i++) {
      const [t1, t2, s1, s2] = qPairs[i];
      matches.push({
        stage: 'quarterfinal',
        label: 'QF ' + (i + 1),
        team1_id: t1,
        team2_id: t2,
        team1_source: s1,
        team2_source: s2,
        order: order++,
        status: 'upcoming',
        score: { team1: 0, team2: 0 },
      });
    }

    // Semis: QF1 winner vs QF2 winner, QF3 winner vs QF4 winner
    matches.push({
      stage: 'semifinal',
      label: 'Semi 1',
      team1_id: null,
      team2_id: null,
      team1_source: 'qf1_winner',
      team2_source: 'qf2_winner',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
    matches.push({
      stage: 'semifinal',
      label: 'Semi 2',
      team1_id: null,
      team2_id: null,
      team1_source: 'qf3_winner',
      team2_source: 'qf4_winner',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
    matches.push({
      stage: 'third_place',
      label: '3rd Place Match',
      team1_id: null,
      team2_id: null,
      team1_source: 'semi1_loser',
      team2_source: 'semi2_loser',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
    matches.push({
      stage: 'final',
      label: 'Final',
      team1_id: null,
      team2_id: null,
      team1_source: 'semi1_winner',
      team2_source: 'semi2_winner',
      order: order++,
      status: 'upcoming',
      score: { team1: 0, team2: 0 },
    });
  }

  return matches;
}

/**
 * After quarterfinals finish, populate semifinal fixtures with winners.
 */
export async function populateKnockoutFromQuarters(allMatches) {
  const matchEntries = Object.entries(allMatches || {});
  const quarters = matchEntries
    .filter(([, m]) => m.stage === 'quarterfinal' && m.status === 'finished')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  if (quarters.length < 4) return; // All 4 quarterfinals must be finished

  const qfWinners = quarters.map(([, m]) => m.winner_id);

  const updates = {};
  const semis = matchEntries
    .filter(([, m]) => m.stage === 'semifinal')
    .sort((a, b) => (a[1].order || 0) - (b[1].order || 0));

  if (semis.length >= 2) {
    // Semi 1: QF1 winner vs QF2 winner
    updates[`matches/${semis[0][0]}/team1_id`] = qfWinners[0];
    updates[`matches/${semis[0][0]}/team2_id`] = qfWinners[1];
    // Semi 2: QF3 winner vs QF4 winner
    updates[`matches/${semis[1][0]}/team1_id`] = qfWinners[2];
    updates[`matches/${semis[1][0]}/team2_id`] = qfWinners[3];
  }

  if (Object.keys(updates).length > 0) {
    await update(beerpongRef(''), updates);
  }
}

/**
 * Check if all quarterfinal matches are finished.
 */
export function areAllQuarterfinalsFinished(allMatches) {
  const qfMatches = Object.values(allMatches || {}).filter((m) => m.stage === 'quarterfinal');
  return qfMatches.length > 0 && qfMatches.every((m) => m.status === 'finished');
}

/**
 * Recalculate and write standings for round-robin format (single standings table).
 */
export async function recalculateAndWriteRoundRobinStandings(allMatches, teamIds) {
  const rrMatches = Object.values(allMatches || {}).filter(
    (m) => m.stage === 'round_robin' && m.status === 'finished'
  );
  const standings = calculateStandings(rrMatches, teamIds);
  const standingsObj = {};
  for (const s of standings) {
    standingsObj[s.teamId] = s;
  }
  await set(beerpongRef('standings/overall'), standingsObj);
  return standings;
}
