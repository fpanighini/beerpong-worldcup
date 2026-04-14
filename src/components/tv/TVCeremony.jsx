import { useState, useEffect } from 'react';
import { useFirebaseValue } from '../../hooks/useFirebase';
import LoadingSpinner from '../ui/LoadingSpinner';

const styles = {
  container: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0a',
    color: '#fff',
    fontFamily: 'Oswald, sans-serif',
    overflow: 'hidden',
  },
  megaTitle: {
    fontSize: 96,
    fontWeight: 900,
    textTransform: 'uppercase',
    letterSpacing: 12,
    color: '#d4af37',
    textShadow: '0 0 60px rgba(212,175,55,0.4)',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 36,
    fontWeight: 400,
    color: '#888',
    letterSpacing: 6,
    marginTop: 16,
    textTransform: 'uppercase',
  },
  playerCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  playerPhoto: {
    width: 300,
    height: 300,
    borderRadius: '50%',
    objectFit: 'cover',
    objectPosition: 'top',
    border: '4px solid #d4af37',
    background: '#222',
  },
  playerName: {
    fontSize: 72,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 4,
  },
  playerNickname: {
    fontSize: 36,
    color: '#d4af37',
    fontWeight: 400,
  },
  championTitle: {
    fontSize: 48,
    fontWeight: 400,
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 8,
    marginBottom: 24,
  },
  championNames: {
    fontSize: 72,
    fontWeight: 700,
    color: '#d4af37',
    textTransform: 'uppercase',
    letterSpacing: 4,
    textAlign: 'center',
  },
  drawReveal: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 32,
  },
  drawTitle: {
    fontSize: 48,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 6,
    color: '#d4af37',
    marginBottom: 32,
  },
  teamCard: {
    background: '#151515',
    border: '2px solid #333',
    borderRadius: 12,
    padding: '20px 48px',
    fontSize: 36,
    fontWeight: 600,
    textAlign: 'center',
    minWidth: 400,
  },
  groupsDisplay: {
    display: 'flex',
    gap: 80,
    justifyContent: 'center',
  },
  groupCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
  },
  groupLabel: {
    fontSize: 36,
    fontWeight: 700,
    color: '#d4af37',
    marginBottom: 8,
  },
  groupTeam: {
    fontSize: 28,
    padding: '8px 32px',
    background: '#151515',
    borderRadius: 8,
    border: '1px solid #333',
    minWidth: 300,
    textAlign: 'center',
  },
  announcement: {
    fontSize: 64,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 8,
    color: '#d4af37',
    textAlign: 'center',
    textShadow: '0 0 40px rgba(212,175,55,0.4)',
  },
  countdown: {
    fontSize: 180,
    fontWeight: 900,
    color: '#d4af37',
    textShadow: '0 0 80px rgba(212,175,55,0.6)',
  },
};

export default function TVCeremony({ step = 0 }) {
  const { value: players, loading: l1 } = useFirebaseValue('players');
  const { value: teams, loading: l2 } = useFirebaseValue('teams');
  const { value: groups, loading: l3 } = useFirebaseValue('groups');
  const { value: currentIndex, loading: l4 } = useFirebaseValue('ceremony/current_player_index');
  const { value: ceremony } = useFirebaseValue('ceremony');
  const { value: gallery } = useFirebaseValue('gallery');
  const { value: features } = useFirebaseValue('config/features');
  const pastChampions = features?.past_champions === true;
  const [throwbackIdx, setThrowbackIdx] = useState(0);

  if (l1 || l2 || l3 || l4) return <LoadingSpinner />;

  const getTeamLabel = (teamId) => {
    const team = teams?.[teamId];
    if (!team) return '?';
    if (team.name) return team.name;
    const p1 = players?.[team.player1_id]?.nickname || '?';
    const p2 = players?.[team.player2_id]?.nickname || '?';
    return `${p1} & ${p2}`;
  };

  const playerList = players ? Object.entries(players) : [];
  const currentPlayer = playerList[currentIndex || 0];

  // Step 0: Throwback — cycle through 2025 gallery photos
  const throwbackPhotos = gallery
    ? Object.values(gallery).filter(i => i.caption?.includes('2025')).sort((a, b) => (a.order || 0) - (b.order || 0))
    : [];

  useEffect(() => {
    if (step !== 0 || throwbackPhotos.length === 0) return;
    const interval = setInterval(() => {
      setThrowbackIdx(prev => (prev + 1) % throwbackPhotos.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [step, throwbackPhotos.length]);

  if (step === 0) {
    if (!pastChampions) {
      return (
        <div style={styles.container}>
          <div style={styles.megaTitle}>Welcome</div>
          <div style={styles.subtitle}>Press next to continue</div>
        </div>
      );
    }
    const photo = throwbackPhotos[throwbackIdx % Math.max(throwbackPhotos.length, 1)];
    return (
      <div style={styles.container}>
        <div style={styles.megaTitle}>2025 Throwback</div>
        {photo ? (
          <img src={photo.url} alt={photo.caption} style={{
            maxWidth: '70vw', maxHeight: '55vh', borderRadius: 16,
            border: '4px solid #d4af37', objectFit: 'contain', marginTop: 32,
          }} />
        ) : null}
        {photo?.caption && (
          <div style={{ ...styles.subtitle, marginTop: 16 }}>{photo.caption}</div>
        )}
      </div>
    );
  }

  // Step 1: Player presentation
  if (step === 1) {
    if (!currentPlayer) {
      return (
        <div style={styles.container}>
          <div style={styles.megaTitle}>Meet the Players</div>
        </div>
      );
    }
    const [, player] = currentPlayer;
    return (
      <div style={styles.container}>
        <div style={styles.playerCard}>
          {player.photo_url && (
            <img
              src={player.photo_url}
              alt={player.name}
              style={styles.playerPhoto}
            />
          )}
          <div style={styles.playerName}>{player.name}</div>
          {player.nickname && (
            <div style={styles.playerNickname}>"{player.nickname}"</div>
          )}
          <div style={{ display: 'flex', gap: 40, marginTop: 24, fontSize: 28, color: '#ccc', fontFamily: 'var(--font-heading)' }}>
            {player.height && <span>{player.height} cm</span>}
            {player.weight && <span>{player.weight} kg</span>}
            {player.dominant_hand && <span>{player.dominant_hand === 'left' ? 'Zurdo' : 'Diestro'}</span>}
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Champion pair announcement (skip if past_champions is off)
  if (step === 2) {
    if (!pastChampions) {
      return (
        <div style={styles.container}>
          <div style={styles.megaTitle}>Get Ready</div>
          <div style={styles.subtitle}>Press next to continue</div>
        </div>
      );
    }
    return (
      <div style={styles.container}>
        <div style={styles.championTitle}>Defending Champions</div>
        <div style={styles.megaTitle}>Reigning Champions</div>
        <div style={styles.subtitle}>Will they defend their title?</div>
      </div>
    );
  }

  // Step 3: Team draw reveal (progressive)
  if (step === 3) {
    const teamEntries = teams ? Object.entries(teams) : [];
    const revealIndex = ceremony?.current_pair_index || 0;
    return (
      <div style={styles.container}>
        <div style={styles.drawTitle}>Team Draw</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'center', maxWidth: 1200 }}>
          {teamEntries.slice(0, revealIndex + 1).map(([tid], i) => (
            <div key={tid} style={{
              ...styles.teamCard,
              animation: i === revealIndex ? 'fadeSlideIn 0.8s ease-out' : 'none',
              border: i === revealIndex ? '2px solid #d4af37' : '1px solid #333',
              boxShadow: i === revealIndex ? '0 0 30px rgba(212,175,55,0.3)' : 'none',
            }}>
              {getTeamLabel(tid)}
            </div>
          ))}
        </div>
        <div style={{ ...styles.subtitle, marginTop: 32 }}>
          {revealIndex < teamEntries.length - 1 ? `Team ${revealIndex + 1} of ${teamEntries.length}` : 'All teams revealed!'}
        </div>
      </div>
    );
  }

  // Step 4: Group draw reveal (progressive)
  if (step === 4) {
    const revealIndex = ceremony?.current_group_reveal_index || 0;
    const allGroupTeams = [];
    for (const [gid, group] of Object.entries(groups || {})) {
      for (const tid of (group.team_ids || [])) {
        allGroupTeams.push({ gid, tid, groupName: group.name || gid });
      }
    }
    const revealed = allGroupTeams.slice(0, revealIndex + 1);
    const groupARevealed = revealed.filter(t => t.gid === 'groupA');
    const groupBRevealed = revealed.filter(t => t.gid === 'groupB');

    return (
      <div style={styles.container}>
        <div style={styles.drawTitle}>Group Draw</div>
        <div style={styles.groupsDisplay}>
          <div style={styles.groupCol}>
            <div style={styles.groupLabel}>Group A</div>
            {groupARevealed.map((t, i) => (
              <div key={t.tid} style={{
                ...styles.groupTeam,
                animation: i === groupARevealed.length - 1 && revealed.length === revealIndex + 1 ? 'fadeSlideIn 0.8s ease-out' : 'none',
              }}>
                {getTeamLabel(t.tid)}
              </div>
            ))}
          </div>
          <div style={styles.groupCol}>
            <div style={styles.groupLabel}>Group B</div>
            {groupBRevealed.map((t, i) => (
              <div key={t.tid} style={{
                ...styles.groupTeam,
                animation: i === groupBRevealed.length - 1 && revealed.length === revealIndex + 1 ? 'fadeSlideIn 0.8s ease-out' : 'none',
              }}>
                {getTeamLabel(t.tid)}
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...styles.subtitle, marginTop: 32 }}>
          {revealIndex < allGroupTeams.length - 1 ? `Team ${revealIndex + 1} of ${allGroupTeams.length}` : 'All groups revealed!'}
        </div>
      </div>
    );
  }

  // Step 5: Betting open
  if (step === 5) {
    return (
      <div style={styles.container}>
        <div style={styles.announcement}>Betting Is Now Open</div>
        <div style={{ ...styles.subtitle, marginTop: 32 }}>
          Place your bets on the first match!
        </div>
      </div>
    );
  }

  // Step 6: Let the games begin
  if (step === 6) {
    return (
      <div style={styles.container}>
        <div style={styles.megaTitle}>Let the Games Begin</div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.megaTitle}>Ceremony</div>
    </div>
  );
}
