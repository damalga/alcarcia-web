import { useState } from "react";
import { formatTime, useRadio } from "../radio/RadioContext";

function RadioFloat({ onOpenRadioPage }) {
  const {
    currentTrack,
    elapsed,
    duration,
    mode,
    externalRadioUrl,
    isPlaying,
    isLoading,
    error,
    volume,
    isMuted,
    togglePlay,
    setVolume,
    toggleMute,
  } = useRadio();

  const [minimized, setMinimized] = useState(false);

  const radioHref = externalRadioUrl || "/radio";
  const isExternal = Boolean(externalRadioUrl);

  const handleOpenRadio = (e) => {
    if (isExternal || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onOpenRadioPage();
  };

  const statusLabel = isLoading
    ? "SYNC"
    : mode === "live"
      ? "LIVE"
      : isPlaying
        ? "ON AIR"
        : "RADIO";

  const progressPct =
    mode === "fallback" && duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;

  if (minimized) {
    return (
      <aside className="radio-float radio-float--minimized" aria-label="Alcarcia Radio">
        <button
          type="button"
          className="radio-float__btn radio-float__btn--play"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause radio" : "Play radio"}
        >
          {isPlaying ? "❚❚" : "▶"}
        </button>
        <button
          type="button"
          className="radio-float__chip-expand"
          onClick={() => setMinimized(false)}
          aria-label="Expand radio player"
        >
          <span
            className={`radio-dot ${isPlaying ? (mode === "live" ? "is-live" : "is-on-air") : ""}`}
            aria-hidden="true"
          />
          <span className="radio-float__chip-label">RADIO</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="radio-float" aria-label="Alcarcia Radio">
      <div className="radio-float__top">
        <div className="radio-float__badge">
          <span
            className={`radio-dot ${isPlaying ? (mode === "live" ? "is-live" : "is-on-air") : ""}`}
            aria-hidden="true"
          />
          <span className="radio-float__status">ALCARCIA RADIO · {statusLabel}</span>
        </div>
        <div className="radio-float__top-actions">
          <a
            href={radioHref}
            className="radio-float__link"
            onClick={handleOpenRadio}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            title="Open radio page & tracklist"
          >
            TRACKLIST ↗
          </a>
          <button
            type="button"
            className="radio-float__icon-btn"
            onClick={() => setMinimized(true)}
            aria-label="Minimize radio player"
            title="Minimize"
          >
            —
          </button>
        </div>
      </div>

      <div className="radio-float__body">
        <button
          type="button"
          className={`radio-float__btn radio-float__btn--play ${isPlaying ? "is-playing" : ""}`}
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause radio" : "Play radio"}
        >
          {isLoading ? "…" : isPlaying ? "❚❚" : "▶"}
        </button>

        <div className="radio-float__meta">
          <div className="radio-float__title" title={currentTrack?.title || "Alcarcia Radio"}>
            {currentTrack?.title || "Cargando señal…"}
          </div>
          <div className="radio-float__sub">
            <span>{currentTrack?.artist || "Alcarcia"}</span>
            {mode === "fallback" && duration > 0 ? (
              <span className="radio-float__time">
                {formatTime(elapsed)} / {formatTime(duration)}
              </span>
            ) : (
              <span className="radio-float__time">STREAM</span>
            )}
          </div>
        </div>

        <div className="radio-float__volume">
          <button
            type="button"
            className="radio-float__icon-btn"
            onClick={toggleMute}
            aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
            title={isMuted || volume === 0 ? "Unmute" : "Mute"}
          >
            {isMuted || volume === 0 ? "×" : "♪"}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.02"
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(e.target.value)}
            aria-label="Volume"
            className="radio-range"
          />
        </div>
      </div>

      {error && <div className="radio-float__error">{error}</div>}

      <div className="radio-float__progress" aria-hidden="true">
        <div
          className={`radio-float__progress-bar ${mode === "live" && isPlaying ? "is-live" : ""}`}
          style={{ width: mode === "live" ? "100%" : `${progressPct}%` }}
        />
      </div>
    </aside>
  );
}

export default RadioFloat;
