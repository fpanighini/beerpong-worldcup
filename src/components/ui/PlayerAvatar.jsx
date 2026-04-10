/**
 * Circular player photo avatar with fallback initial.
 */
export default function PlayerAvatar({ player, size = 36, style }) {
  if (!player) return null;
  const s = {
    width: size, height: size, borderRadius: '50%', objectFit: 'cover',
    objectPosition: 'top', flexShrink: 0, ...style,
  };
  if (player.photo_url) {
    return <img src={player.photo_url} alt={player.nickname || player.name} style={s} />;
  }
  // Fallback: initial in a circle
  const initial = (player.nickname || player.name || '?')[0].toUpperCase();
  return (
    <span style={{ ...s, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', fontSize: size * 0.45, fontWeight: 700 }}>
      {initial}
    </span>
  );
}
