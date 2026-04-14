/**
 * Shared team helpers that support 2 or 3 player teams.
 */

/**
 * Get all player IDs from a team (supports optional player3_id).
 */
export function getTeamPlayerIds(team) {
  if (!team) return [];
  const ids = [team.player1_id, team.player2_id];
  if (team.player3_id) ids.push(team.player3_id);
  return ids.filter(Boolean);
}

/**
 * Get a display label for a team.
 * If the team has a custom name, returns that. Otherwise joins player nicknames.
 */
export function teamLabel(team, players) {
  if (!team) return '?';
  if (team.name && typeof team.name === 'string') return team.name;
  return getTeamPlayerIds(team)
    .map((pid) => players?.[pid]?.nickname || players?.[pid]?.name || '?')
    .join(' & ');
}

/**
 * Check if a player belongs to a team.
 */
export function isPlayerOnTeam(playerId, team) {
  if (!team || !playerId) return false;
  return getTeamPlayerIds(team).includes(playerId);
}

/**
 * Calculate average Elo for a team with any number of players.
 */
export function getTeamEloAvg(team, eloMap) {
  const pids = getTeamPlayerIds(team);
  if (pids.length === 0) return 1000;
  return pids.reduce((sum, pid) => sum + (eloMap?.[pid] || 1000), 0) / pids.length;
}
