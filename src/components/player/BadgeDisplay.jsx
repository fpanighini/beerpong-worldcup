const BADGE_CONFIG = {
  hat_trick: { name: 'Hat Trick', icon: '3+', description: '3+ cups in a match' },
  perfect_game: { name: 'Perfect Game', icon: '6-0', description: 'Team scored 6, opponent 0' },
  solo_carry: { name: 'Solo Carry', icon: '1v', description: 'Scored all team cups in a win' },
  clean_sheet: { name: 'Clean Sheet', icon: 'CS', description: 'Won with opponent scoring 0' },
  giant_killer: { name: 'Giant Killer', icon: 'GK', description: 'Beat the defending champions' },
};

export default function BadgeDisplay({ badges = {} }) {
  const earnedBadges = Object.entries(badges).filter(
    ([key, val]) => val && val.count > 0 && BADGE_CONFIG[key]
  );

  if (earnedBadges.length === 0) {
    return <p className="empty-state" style={{ padding: '8px 0' }}>No badges earned yet.</p>;
  }

  return (
    <div className="badge-display">
      {earnedBadges.map(([key, data]) => {
        const config = BADGE_CONFIG[key];
        return (
          <div key={key} className="badge-item badge-earned" title={config.description}>
            <span className="badge-icon">{config.icon}</span>
            <span className="badge-name">{config.name}</span>
            {data.count > 1 && <span className="badge-count">x{data.count}</span>}
          </div>
        );
      })}
    </div>
  );
}
