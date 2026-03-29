import { useState, useEffect } from 'react';

function formatTime(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.ceil(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/**
 * Countdown timer that reads from Firebase timer state.
 * @param {object} timer - { start, duration_ms, remaining_ms, paused }
 * @param {boolean} isAdmin - Show controls
 * @param {function} onPause
 * @param {function} onResume
 * @param {function} onTimeUp - Called when timer reaches 0
 */
export default function MatchTimer({ timer, isAdmin = false, onPause, onResume, onTimeUp }) {
  const [remaining, setRemaining] = useState(null);
  const [timeUpFired, setTimeUpFired] = useState(false);

  useEffect(() => {
    if (!timer) return;
    setTimeUpFired(false); // Reset when timer changes

    if (timer.paused) {
      setRemaining(timer.remaining_ms || 0);
      return;
    }

    const tick = () => {
      const elapsed = Date.now() - timer.start;
      const left = Math.max(0, timer.duration_ms - elapsed);
      setRemaining(left);

      if (left <= 0 && onTimeUp && !timeUpFired) {
        setTimeUpFired(true);
        onTimeUp();
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [timer, onTimeUp]);

  if (!timer || remaining === null) return null;

  const warningClass = remaining <= 30000 ? 'timer-critical' : remaining <= 120000 ? 'timer-warning' : '';

  return (
    <div className={`match-timer ${warningClass}`}>
      <span className="timer-display">{formatTime(remaining)}</span>
      {isAdmin && (
        <div className="timer-controls">
          {timer.paused ? (
            <button className="btn btn-small btn-primary" onClick={onResume}>Resume</button>
          ) : (
            <button className="btn btn-small btn-secondary" onClick={onPause}>Pause</button>
          )}
        </div>
      )}
    </div>
  );
}
