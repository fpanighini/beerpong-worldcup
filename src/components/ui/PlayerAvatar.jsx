import { useState } from 'react';

/**
 * Circular player photo avatar with fallback initial.
 * Clicking opens a full-size lightbox of the photo.
 */
export default function PlayerAvatar({ player, size = 36, style, clickable = false }) {
  const [showFull, setShowFull] = useState(false);

  if (!player) return null;
  const s = {
    width: size, height: size, borderRadius: '50%', objectFit: 'cover',
    objectPosition: 'top', flexShrink: 0, cursor: player.photo_url && clickable ? 'pointer' : undefined,
    ...style,
  };

  const handleClick = (e) => {
    if (!player.photo_url || !clickable) return;
    e.preventDefault();
    e.stopPropagation();
    setShowFull(true);
  };

  if (!player.photo_url) {
    const initial = (player.nickname || player.name || '?')[0].toUpperCase();
    return (
      <span style={{ ...s, cursor: undefined, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', fontSize: size * 0.45, fontWeight: 700 }}>
        {initial}
      </span>
    );
  }

  return (
    <>
      <img src={player.photo_url} alt={player.nickname || player.name} style={s} onClick={handleClick} />
      {showFull && (
        <div onClick={() => setShowFull(false)} style={{
          position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}>
          <div style={{ textAlign: 'center' }}>
            <img src={player.photo_url} alt={player.nickname || player.name} style={{
              maxWidth: '85vw', maxHeight: '75vh', borderRadius: 12,
              border: '3px solid var(--gold)', objectFit: 'contain',
            }} />
            <div style={{ color: 'var(--gold)', fontFamily: 'var(--font-heading)', fontSize: 24, marginTop: 16, textTransform: 'uppercase' }}>
              {player.nickname || player.name}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
