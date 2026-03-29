/**
 * Full Tournament Simulation Script
 * Run: node simulate.cjs
 *
 * Resets Firebase and plays a complete tournament with random results.
 * After running, browse the live site to inspect all pages.
 */

const FIREBASE_URL = 'https://dog-calendar-96cd5-default-rtdb.firebaseio.com';
const crypto = require('crypto');

function sha256(str) { return crypto.createHash('sha256').update(str).digest('hex'); }
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = rand(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

async function fb(path, method = 'GET', data = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (data) opts.body = JSON.stringify(data);
  const res = await fetch(`${FIREBASE_URL}/beerpong${path}.json`, opts);
  if (!res.ok) throw new Error(`Firebase ${method} ${path}: ${res.status}`);
  return res.json();
}

// ---- Players ----
const PLAYERS = [
  { name: 'Franco Panighini', nickname: 'Franco', username: 'franco' },
  { name: 'Santiago Lopez', nickname: 'Santi', username: 'santi' },
  { name: 'Manuel Garcia', nickname: 'Manés', username: 'manes' },
  { name: 'Lucas Martinez', nickname: 'Lucho', username: 'lucho' },
  { name: 'Matias Rodriguez', nickname: 'Mati', username: 'mati' },
  { name: 'Nicolas Fernandez', nickname: 'Nico', username: 'nico' },
  { name: 'Tomas Gonzalez', nickname: 'Tomi', username: 'tomi' },
  { name: 'Federico Alvarez', nickname: 'Fede', username: 'fede' },
  { name: 'Agustin Perez', nickname: 'Agus', username: 'agus' },
  { name: 'Joaquin Diaz', nickname: 'Joaco', username: 'joaco' },
  { name: 'Martin Sanchez', nickname: 'Tincho', username: 'tincho' },
  { name: 'Pablo Romero', nickname: 'Pabli', username: 'pabli' },
  { name: 'Diego Torres', nickname: 'Dieguito', username: 'diego' },
  { name: 'Andres Ruiz', nickname: 'Andy', username: 'andy' },
  { name: 'Sebastian Morales', nickname: 'Seba', username: 'seba' },
  { name: 'Ignacio Castro', nickname: 'Nacho', username: 'nacho' },
];

async function simulate() {
  console.log('=== FARNET BEERPONG WORLD CUP — SIMULATION ===\n');

  // 1. Reset
  console.log('1. Resetting Firebase...');
  await fb('', 'DELETE');

  // 2. Seed players
  console.log('2. Creating 16 players...');
  const pinHash = sha256('1234');
  const playerIds = [];
  const players = {};
  const elo = {};
  for (let i = 0; i < PLAYERS.length; i++) {
    const id = `player_${String(i + 1).padStart(2, '0')}`;
    playerIds.push(id);
    players[id] = {
      name: PLAYERS[i].name, nickname: PLAYERS[i].nickname, username: PLAYERS[i].username,
      pin_hash: pinHash, dominant_hand: Math.random() > 0.15 ? 'right' : 'left',
      height: rand(165, 190), weight: rand(65, 90), nemesis: null,
      photo_url: null, video_url: null, is_admin: i === 0,
      elo_rating: 1000, created_at: Date.now(),
    };
    elo[id] = 1000;
  }

  await fb('', 'PATCH', {
    config: {
      tournament_name: 'Farnet Beerpong World Cup 2026',
      format: 'groups_knockout', timer_default_minutes: 20, cups_per_side: 6,
      phase: 'group_stage', admin_password_hash: sha256('admin123'),
      champion_pair: { player1Id: 'player_01', player2Id: 'player_02' },
      draw_probability_base: 0.15, odds_overround: 0.05, elo_k_factor: 32,
    },
    players, elo,
  });

  // 3. Draw teams
  console.log('3. Drawing teams...');
  const champPair = { p1: 'player_01', p2: 'player_02' };
  const remaining = shuffle(playerIds.filter(id => id !== champPair.p1 && id !== champPair.p2));
  const teamData = {};
  const teamIds = [];
  // Champion pair
  const champTeamId = 'team_01';
  teamData[champTeamId] = { player1_id: champPair.p1, player2_id: champPair.p2, is_champion_pair: true, name: '', group_id: null };
  teamIds.push(champTeamId);
  for (let i = 0; i < remaining.length - 1; i += 2) {
    const tid = `team_${String(teamIds.length + 1).padStart(2, '0')}`;
    teamData[tid] = { player1_id: remaining[i], player2_id: remaining[i + 1], is_champion_pair: false, name: '', group_id: null };
    teamIds.push(tid);
  }
  await fb('/teams', 'PUT', teamData);

  // 4. Draw groups
  console.log('4. Drawing groups...');
  const otherTeams = shuffle(teamIds.filter(t => t !== champTeamId));
  const groupA = [champTeamId, ...otherTeams.slice(0, 3)];
  const groupB = otherTeams.slice(3, 7);

  for (const tid of groupA) await fb(`/teams/${tid}/group_id`, 'PUT', 'groupA');
  for (const tid of groupB) await fb(`/teams/${tid}/group_id`, 'PUT', 'groupB');
  await fb('/groups', 'PUT', {
    groupA: { name: 'Group A', team_ids: groupA },
    groupB: { name: 'Group B', team_ids: groupB },
  });

  const getTeamLabel = (tid) => {
    const t = teamData[tid];
    return `${PLAYERS[playerIds.indexOf(t.player1_id)]?.nickname} & ${PLAYERS[playerIds.indexOf(t.player2_id)]?.nickname}`;
  };

  console.log(`   Group A: ${groupA.map(getTeamLabel).join(', ')}`);
  console.log(`   Group B: ${groupB.map(getTeamLabel).join(', ')}`);

  // 5. Generate fixtures
  console.log('5. Generating fixtures...');
  const fixtures = {};
  let order = 1;

  function roundRobin(teams, groupId) {
    const n = teams.length;
    const fixed = teams[0];
    const rotating = teams.slice(1);
    for (let round = 0; round < n - 1; round++) {
      const pairs = [[fixed, rotating[0]]];
      for (let i = 1; i <= Math.floor((n - 1) / 2); i++) {
        const h = rotating[i]; const a = rotating[n - 1 - i - (n % 2 === 0 ? 0 : 1)];
        if (h && a) pairs.push([h, a]);
      }
      for (const [t1, t2] of pairs) {
        const mid = `match_${String(order).padStart(2, '0')}`;
        fixtures[mid] = { team1_id: t1, team2_id: t2, stage: 'group', group_id: groupId, round: round + 1, order: order++, status: 'upcoming', score: { team1: 0, team2: 0 }, created_at: Date.now() };
      }
      rotating.unshift(rotating.pop());
    }
  }

  roundRobin(groupA, 'groupA');
  roundRobin(groupB, 'groupB');

  // Knockout placeholders
  const koStart = order;
  fixtures[`match_${String(order).padStart(2, '0')}`] = { stage: 'semifinal', label: 'Semi 1', team1_source: 'groupA_1', team2_source: 'groupB_2', team1_id: null, team2_id: null, order: order++, status: 'upcoming', score: { team1: 0, team2: 0 }, created_at: Date.now() };
  fixtures[`match_${String(order).padStart(2, '0')}`] = { stage: 'semifinal', label: 'Semi 2', team1_source: 'groupB_1', team2_source: 'groupA_2', team1_id: null, team2_id: null, order: order++, status: 'upcoming', score: { team1: 0, team2: 0 }, created_at: Date.now() };
  fixtures[`match_${String(order).padStart(2, '0')}`] = { stage: 'third_place', label: '3rd Place', team1_source: 'semi1_loser', team2_source: 'semi2_loser', team1_id: null, team2_id: null, order: order++, status: 'upcoming', score: { team1: 0, team2: 0 }, created_at: Date.now() };
  fixtures[`match_${String(order).padStart(2, '0')}`] = { stage: 'final', label: 'Final', team1_source: 'semi1_winner', team2_source: 'semi2_winner', team1_id: null, team2_id: null, order: order++, status: 'upcoming', score: { team1: 0, team2: 0 }, created_at: Date.now() };

  await fb('/matches', 'PUT', fixtures);
  console.log(`   ${Object.keys(fixtures).length} matches created (${order - koStart - 4} group + 4 knockout)`);

  // 6. Initialize betting
  console.log('6. Initializing betting...');
  const balances = {};
  for (const pid of playerIds) {
    balances[pid] = { balance: 10000, total_wagered: 0, total_won: 0, bets_placed: 0, bets_won: 0 };
  }
  await fb('/betting/balances', 'PUT', balances);
  await fb('/betting/locked', 'PUT', { pre_tournament: true });

  // 6b. Place some pre-tournament bets
  console.log('   Placing pre-tournament bets...');
  const bets = {};
  let betCount = 0;
  for (const pid of playerIds) {
    // Each player bets on a random team to win champion
    const randomTeam = pick(teamIds);
    const betId = 'bet_' + String(++betCount).padStart(3, '0');
    const amount = rand(200, 800);
    bets[betId] = {
      player_id: pid, type: 'pre_tournament', category: 'champion',
      match_id: null, selection: randomTeam, amount, odds: 4.0 + Math.random() * 4,
      potential_payout: Math.round(amount * (4 + Math.random() * 4)),
      status: 'pending', placed_at: Date.now(),
    };
    balances[pid].balance -= amount;
    balances[pid].total_wagered += amount;
    balances[pid].bets_placed++;
  }
  await fb('/betting/bets', 'PUT', bets);
  await fb('/betting/balances', 'PUT', balances);
  console.log('   ' + betCount + ' pre-tournament bets placed');

  // 6c. Place match bets during group stage
  async function placeMatchBets(matchId, match) {
    for (const pid of playerIds.slice(0, 8)) { // Half the players bet on each match
      const betId = 'bet_' + String(++betCount).padStart(3, '0');
      const sel = Math.random() < 0.45 ? 'team1' : Math.random() < 0.8 ? 'team2' : 'draw';
      const amount = rand(100, 400);
      if (balances[pid].balance < amount) continue;
      bets[betId] = {
        player_id: pid, type: 'pre_match', category: 'match_result',
        match_id: matchId, selection: sel, amount, odds: 1.8 + Math.random() * 2,
        potential_payout: Math.round(amount * (1.8 + Math.random() * 2)),
        status: 'pending', placed_at: Date.now(),
      };
      balances[pid].balance -= amount;
      balances[pid].total_wagered += amount;
      balances[pid].bets_placed++;
    }
  }

  async function resolveMatchBetsLocal(matchId, result) {
    for (const [betId, bet] of Object.entries(bets)) {
      if (bet.status !== 'pending' || bet.match_id !== matchId) continue;
      let won = false;
      if (bet.category === 'match_result') {
        if (bet.selection === 'team1' && result.winnerId === fixtures[matchId]?.team1_id) won = true;
        else if (bet.selection === 'team2' && result.winnerId === fixtures[matchId]?.team2_id) won = true;
        else if (bet.selection === 'draw' && !result.winnerId) won = true;
      }
      bets[betId].status = won ? 'won' : 'lost';
      bets[betId].resolved_at = Date.now();
      if (won) {
        const payout = Math.round(bet.amount * bet.odds);
        bets[betId].payout = payout;
        balances[bet.player_id].balance += payout;
        balances[bet.player_id].total_won += payout;
        balances[bet.player_id].bets_won++;
      } else {
        bets[betId].payout = 0;
      }
    }
  }

  // 7. Play group matches
  console.log('\n7. Playing group stage...');
  const groupMatches = Object.entries(fixtures).filter(([, m]) => m.stage === 'group').sort((a, b) => a[1].order - b[1].order);

  function simulateMatch(t1Id, t2Id, allowDraw = true) {
    const t1 = teamData[t1Id];
    const t2 = teamData[t2Id];
    const t1Players = [t1.player1_id, t1.player2_id];
    const t2Players = [t2.player1_id, t2.player2_id];

    let t1Cups = 6, t2Cups = 6;
    const playerStats = {};
    for (const p of [...t1Players, ...t2Players]) playerStats[p] = { cups_scored: 0 };

    const cups = { team1: {}, team2: {} };
    for (let i = 0; i < 6; i++) {
      cups.team1[i] = { sunk: false, sunk_by: null, sunk_at: null };
      cups.team2[i] = { sunk: false, sunk_by: null, sunk_at: null };
    }

    let turns = 0;
    const maxTurns = allowDraw ? 40 : 200;

    while (t1Cups > 0 && t2Cups > 0 && turns < maxTurns) {
      // Team 1 attacks team 2's cups
      if (Math.random() < 0.55 && t2Cups > 0) {
        const unsunk = Object.entries(cups.team2).filter(([, c]) => !c.sunk).map(([i]) => Number(i));
        if (unsunk.length > 0) {
          const cupIdx = pick(unsunk);
          const scorer = pick(t1Players);
          cups.team2[cupIdx] = { sunk: true, sunk_by: scorer, sunk_at: Date.now() };
          playerStats[scorer].cups_scored++;
          t2Cups--;
        }
      }
      // Check if match ended (knockout: stop immediately when one side hits 0)
      if (t2Cups <= 0) break;
      // Team 2 attacks team 1's cups
      if (Math.random() < 0.55 && t1Cups > 0) {
        const unsunk = Object.entries(cups.team1).filter(([, c]) => !c.sunk).map(([i]) => Number(i));
        if (unsunk.length > 0) {
          const cupIdx = pick(unsunk);
          const scorer = pick(t2Players);
          cups.team1[cupIdx] = { sunk: true, sunk_by: scorer, sunk_at: Date.now() };
          playerStats[scorer].cups_scored++;
          t1Cups--;
        }
      }
      turns++;
    }

    const score = { team1: 6 - t2Cups, team2: 6 - t1Cups };
    let winnerId = null;
    if (score.team1 > score.team2) winnerId = t1Id;
    else if (score.team2 > score.team1) winnerId = t2Id;
    else if (!allowDraw) {
      // Tiebreaker for group matches that hit maxTurns with equal cups
      // In knockout this shouldn't happen since we break on 0 cups
      winnerId = Math.random() < 0.5 ? t1Id : t2Id;
    }

    return { score, winnerId, playerStats, cups };
  }

  // Elo update helper
  const currentElo = { ...elo }; // mutable copy
  function updateEloAfterMatch(match, result) {
    const t1 = teamData[match.team1_id];
    const t2 = teamData[match.team2_id];
    if (!t1 || !t2) return;
    const t1Elo = ((currentElo[t1.player1_id] || 1000) + (currentElo[t1.player2_id] || 1000)) / 2;
    const t2Elo = ((currentElo[t2.player1_id] || 1000) + (currentElo[t2.player2_id] || 1000)) / 2;
    const expected1 = 1 / (1 + Math.pow(10, (t2Elo - t1Elo) / 400));
    const cupDiff = (result.score.team1 || 0) - (result.score.team2 || 0);
    const margin = 1 + Math.abs(cupDiff) * 0.1;
    const actual1 = result.winnerId === match.team1_id ? 1 : result.winnerId === match.team2_id ? 0 : 0.5;
    for (const pid of [t1.player1_id, t1.player2_id]) {
      currentElo[pid] = Math.round((currentElo[pid] || 1000) + 32 * margin * (actual1 - expected1));
    }
    for (const pid of [t2.player1_id, t2.player2_id]) {
      currentElo[pid] = Math.round((currentElo[pid] || 1000) + 32 * margin * ((1 - actual1) - (1 - expected1)));
    }
  }

  // Play each group match
  for (const [mid, match] of groupMatches) {
    await placeMatchBets(mid, match);
    const result = simulateMatch(match.team1_id, match.team2_id, true);
    await fb(`/matches/${mid}`, 'PATCH', {
      status: 'finished', score: result.score, winner_id: result.winnerId,
      player_stats: result.playerStats, cups: result.cups,
      finished_at: Date.now(), started_at: Date.now() - 600000,
    });
    updateEloAfterMatch(match, result);
    await resolveMatchBetsLocal(mid, result);
    console.log(`   ${getTeamLabel(match.team1_id)} ${result.score.team1}-${result.score.team2} ${getTeamLabel(match.team2_id)}${result.winnerId ? '' : ' (draw)'}`);
  }
  // Write Elo and bets after group stage
  await fb('/elo', 'PUT', currentElo);
  await fb('/betting/bets', 'PUT', bets);
  await fb('/betting/balances', 'PUT', balances);
  console.log('   Elo + bets updated after group stage (' + betCount + ' total bets)');

  // 8. Calculate standings
  console.log('\n8. Calculating standings...');
  for (const [groupId, groupTeamIds] of [['groupA', groupA], ['groupB', groupB]]) {
    const standings = {};
    for (const tid of groupTeamIds) {
      standings[tid] = { teamId: tid, played: 0, won: 0, drawn: 0, lost: 0, cups_for: 0, cups_against: 0, cup_diff: 0, points: 0 };
    }
    for (const [, m] of groupMatches) {
      if (m.group_id !== groupId) continue;
      const res = (await fb(`/matches/${Object.entries(fixtures).find(([k, v]) => v === m)?.[0]}`));
      // Use our simulated data directly
    }
    // Re-read matches from Firebase
    const allMatches = await fb('/matches');
    for (const [, m] of Object.entries(allMatches)) {
      if (m.status !== 'finished' || m.group_id !== groupId) continue;
      const t1 = standings[m.team1_id];
      const t2 = standings[m.team2_id];
      if (!t1 || !t2) continue;
      const s1 = m.score?.team1 || 0;
      const s2 = m.score?.team2 || 0;
      t1.played++; t2.played++;
      t1.cups_for += s1; t1.cups_against += s2;
      t2.cups_for += s2; t2.cups_against += s1;
      if (s1 > s2) { t1.won++; t1.points += 3; t2.lost++; }
      else if (s2 > s1) { t2.won++; t2.points += 3; t1.lost++; }
      else { t1.drawn++; t2.drawn++; t1.points++; t2.points++; }
    }
    for (const s of Object.values(standings)) s.cup_diff = s.cups_for - s.cups_against;
    await fb(`/standings/${groupId}`, 'PUT', standings);

    const sorted = Object.values(standings).sort((a, b) => b.points - a.points || b.cup_diff - a.cup_diff);
    console.log(`   ${groupId}: ${sorted.map(s => `${getTeamLabel(s.teamId)} (${s.points}pts)`).join(', ')}`);
  }

  // 9. Populate knockout
  console.log('\n9. Populating knockout...');
  const standingsData = await fb('/standings');
  const sortGroup = (g) => Object.values(g).sort((a, b) => b.points - a.points || b.cup_diff - a.cup_diff);
  const gA = sortGroup(standingsData.groupA);
  const gB = sortGroup(standingsData.groupB);

  const koMatches = Object.entries(await fb('/matches')).filter(([, m]) => m.stage !== 'group');
  const semi1 = koMatches.find(([, m]) => m.stage === 'semifinal' && m.team1_source === 'groupA_1');
  const semi2 = koMatches.find(([, m]) => m.stage === 'semifinal' && m.team1_source === 'groupB_1');

  if (semi1) await fb(`/matches/${semi1[0]}`, 'PATCH', { team1_id: gA[0].teamId, team2_id: gB[1].teamId });
  if (semi2) await fb(`/matches/${semi2[0]}`, 'PATCH', { team1_id: gB[0].teamId, team2_id: gA[1].teamId });

  console.log(`   Semi 1: ${getTeamLabel(gA[0].teamId)} vs ${getTeamLabel(gB[1].teamId)}`);
  console.log(`   Semi 2: ${getTeamLabel(gB[0].teamId)} vs ${getTeamLabel(gA[1].teamId)}`);

  // 10. Play semifinals
  console.log('\n10. Playing semifinals...');
  const updatedMatches = await fb('/matches');
  const semiEntries = Object.entries(updatedMatches).filter(([, m]) => m.stage === 'semifinal').sort((a, b) => a[1].order - b[1].order);
  const semiResults = [];

  for (const [mid, match] of semiEntries) {
    const result = simulateMatch(match.team1_id, match.team2_id, false);
    await fb(`/matches/${mid}`, 'PATCH', {
      status: 'finished', score: result.score, winner_id: result.winnerId,
      player_stats: result.playerStats, cups: result.cups,
      finished_at: Date.now(), started_at: Date.now() - 600000,
    });
    updateEloAfterMatch(match, result);
    semiResults.push({ matchId: mid, ...result, match });
    console.log(`   ${getTeamLabel(match.team1_id)} ${result.score.team1}-${result.score.team2} ${getTeamLabel(match.team2_id)}`);
  }

  // 11. Populate final + 3rd place
  console.log('\n11. Populating final & 3rd place...');
  const thirdPlace = koMatches.find(([, m]) => m.stage === 'third_place');
  const final = koMatches.find(([, m]) => m.stage === 'final');

  const semi1Result = semiResults[0];
  const semi2Result = semiResults[1];
  const semi1Winner = semi1Result.winnerId;
  const semi1Loser = semi1Result.winnerId === semi1Result.match.team1_id ? semi1Result.match.team2_id : semi1Result.match.team1_id;
  const semi2Winner = semi2Result.winnerId;
  const semi2Loser = semi2Result.winnerId === semi2Result.match.team1_id ? semi2Result.match.team2_id : semi2Result.match.team1_id;

  if (final) await fb(`/matches/${final[0]}`, 'PATCH', { team1_id: semi1Winner, team2_id: semi2Winner });
  if (thirdPlace) await fb(`/matches/${thirdPlace[0]}`, 'PATCH', { team1_id: semi1Loser, team2_id: semi2Loser });

  // 12. Play 3rd place + final
  console.log('\n12. Playing 3rd place & final...');
  for (const [entry, label] of [[thirdPlace, '3rd Place'], [final, 'FINAL']]) {
    if (!entry) continue;
    const [mid] = entry;
    const freshMatch = await fb(`/matches/${mid}`);
    const result = simulateMatch(freshMatch.team1_id, freshMatch.team2_id, false);
    await fb(`/matches/${mid}`, 'PATCH', {
      status: 'finished', score: result.score, winner_id: result.winnerId,
      player_stats: result.playerStats, cups: result.cups,
      finished_at: Date.now(), started_at: Date.now() - 600000,
    });
    updateEloAfterMatch(freshMatch, result);
    console.log(`   ${label}: ${getTeamLabel(freshMatch.team1_id)} ${result.score.team1}-${result.score.team2} ${getTeamLabel(freshMatch.team2_id)}`);
  }
  // Write final Elo
  await fb('/elo', 'PUT', currentElo);
  console.log('   Final Elo ratings updated');

  // 13. Calculate awards
  console.log('\n13. Calculating awards...');
  const allFinalMatches = await fb('/matches');
  const playerCups = {};
  const knockoutCups = {};
  const teamCupsFor = {};
  const teamCupsAgainst = {};

  for (const [, m] of Object.entries(allFinalMatches)) {
    if (m.status !== 'finished') continue;
    for (const [pid, stats] of Object.entries(m.player_stats || {})) {
      playerCups[pid] = (playerCups[pid] || 0) + (stats.cups_scored || 0);
      if (m.stage !== 'group') knockoutCups[pid] = (knockoutCups[pid] || 0) + (stats.cups_scored || 0);
    }
    const s1 = m.score?.team1 || 0;
    const s2 = m.score?.team2 || 0;
    teamCupsFor[m.team1_id] = (teamCupsFor[m.team1_id] || 0) + s1;
    teamCupsFor[m.team2_id] = (teamCupsFor[m.team2_id] || 0) + s2;
    teamCupsAgainst[m.team1_id] = (teamCupsAgainst[m.team1_id] || 0) + s2;
    teamCupsAgainst[m.team2_id] = (teamCupsAgainst[m.team2_id] || 0) + s1;
  }

  const goldenBoot = Object.entries(playerCups).sort((a, b) => b[1] - a[1])[0];
  const clutchPlayer = Object.entries(knockoutCups).sort((a, b) => b[1] - a[1])[0];
  const theWall = Object.entries(teamCupsAgainst).sort((a, b) => a[1] - b[1])[0];
  const topScoringTeam = Object.entries(teamCupsFor).sort((a, b) => b[1] - a[1])[0];

  const finalMatch = Object.values(allFinalMatches).find(m => m.stage === 'final' && m.status === 'finished');
  const champions = finalMatch ? { team_id: finalMatch.winner_id } : null;

  const awards = {
    golden_boot: goldenBoot ? { player_id: goldenBoot[0], cups_scored: goldenBoot[1] } : null,
    clutch_player: clutchPlayer ? { player_id: clutchPlayer[0], knockout_cups: clutchPlayer[1] } : null,
    champions,
    the_wall: theWall ? { team_id: theWall[0], cups_conceded: theWall[1] } : null,
    top_scoring_team: topScoringTeam ? { team_id: topScoringTeam[0], cups_scored: topScoringTeam[1] } : null,
    best_bettor: null,
    mvp: null,
    the_underdog: null,
  };

  // Resolve pre-tournament bets
  const champWinner = finalMatch ? Object.values(allFinalMatches).find(m => m.stage === 'final')?.winner_id : null;
  if (champWinner) {
    for (const [betId, bet] of Object.entries(bets)) {
      if (bet.status !== 'pending' || bet.type !== 'pre_tournament') continue;
      const won = bet.selection === champWinner;
      bets[betId].status = won ? 'won' : 'lost';
      bets[betId].resolved_at = Date.now();
      if (won) {
        const payout = Math.round(bet.amount * bet.odds);
        bets[betId].payout = payout;
        balances[bet.player_id].balance += payout;
        balances[bet.player_id].total_won += payout;
        balances[bet.player_id].bets_won++;
      } else { bets[betId].payout = 0; }
    }
    await fb('/betting/bets', 'PUT', bets);
    await fb('/betting/balances', 'PUT', balances);
    console.log('   Pre-tournament bets resolved');
  }

  // Update best bettor award
  const bestBettorEntry = Object.entries(balances).sort((a, b) => b[1].balance - a[1].balance)[0];
  if (bestBettorEntry) {
    awards.best_bettor = { player_id: bestBettorEntry[0], final_balance: bestBettorEntry[1].balance };
  }

  await fb('/awards', 'PUT', awards);
  await fb('/config/phase', 'PUT', 'finished');

  // 13b. Award badges
  console.log('    Awarding badges...');
  const badges = {};
  const streaks = {};
  const champTeamForBadges = Object.entries(teamData).find(([, t]) => t.is_champion_pair)?.[0];

  for (const [, m] of Object.entries(allFinalMatches)) {
    if (m.status !== 'finished') continue;
    const s1 = m.score?.team1 || 0;
    const s2 = m.score?.team2 || 0;
    const winTeamId = m.winner_id;
    const winTeam = teamData[winTeamId];
    const loseTeamId = winTeamId === m.team1_id ? m.team2_id : m.team1_id;
    const loseScore = winTeamId === m.team1_id ? s2 : s1;

    for (const [pid, stats] of Object.entries(m.player_stats || {})) {
      const cups = stats.cups_scored || 0;
      // Hat Trick
      if (cups >= 3) {
        if (!badges[pid]) badges[pid] = {};
        if (!badges[pid].hat_trick) badges[pid].hat_trick = { count: 0, matches: [] };
        badges[pid].hat_trick.count++;
        badges[pid].hat_trick.matches.push('sim');
      }
      // On Fire streak
      if (!streaks[pid]) streaks[pid] = { current_on_fire: 0, best_on_fire: 0 };
      if (cups >= 3) {
        streaks[pid].current_on_fire++;
        streaks[pid].best_on_fire = Math.max(streaks[pid].best_on_fire, streaks[pid].current_on_fire);
      } else {
        streaks[pid].current_on_fire = 0;
      }
    }

    if (winTeamId && winTeam && loseScore === 0) {
      // Perfect Game + Clean Sheet
      for (const pid of [winTeam.player1_id, winTeam.player2_id]) {
        if (!badges[pid]) badges[pid] = {};
        if (!badges[pid].perfect_game) badges[pid].perfect_game = { count: 0, matches: [] };
        badges[pid].perfect_game.count++;
        if (!badges[pid].clean_sheet) badges[pid].clean_sheet = { count: 0, matches: [] };
        badges[pid].clean_sheet.count++;
      }
    }

    // Giant Killer
    if (winTeamId && loseTeamId === champTeamForBadges && winTeam) {
      for (const pid of [winTeam.player1_id, winTeam.player2_id]) {
        if (!badges[pid]) badges[pid] = {};
        if (!badges[pid].giant_killer) badges[pid].giant_killer = { count: 0, matches: [] };
        badges[pid].giant_killer.count++;
      }
    }
  }

  if (Object.keys(badges).length > 0) await fb('/badges', 'PUT', badges);
  if (Object.keys(streaks).length > 0) await fb('/streaks', 'PUT', streaks);
  const badgeCount = Object.values(badges).reduce((s, b) => s + Object.keys(b).length, 0);
  console.log('    ' + badgeCount + ' badges awarded to ' + Object.keys(badges).length + ' players');

  // 14. Summary
  console.log('\n=== TOURNAMENT COMPLETE ===\n');
  const safeTL = (tid) => { try { return getTeamLabel(tid); } catch { return tid; } };
  const safePN = (pid) => PLAYERS[playerIds.indexOf(pid)]?.nickname || pid;
  if (champions) console.log(`  Champions: ${safeTL(champions.team_id)}`);
  if (goldenBoot) console.log(`  Golden Boot: ${safePN(goldenBoot[0])} (${goldenBoot[1]} cups)`);
  if (clutchPlayer) console.log(`  Clutch Player: ${safePN(clutchPlayer[0])} (${clutchPlayer[1]} knockout cups)`);
  if (theWall) console.log(`  The Wall: ${safeTL(theWall[0])} (${theWall[1]} conceded)`);
  if (topScoringTeam) console.log(`  Top Scoring Team: ${safeTL(topScoringTeam[0])} (${topScoringTeam[1]} cups)`);

  console.log('\n✅ Simulation complete! Browse: https://francopanighinibocho.github.io/beerpong-worldcup/');
  console.log('   Admin: admin123 | All PINs: 1234');
}

simulate().catch(console.error);
