import { formatTime, useRadio } from "../radio/RadioContext";

const DEFAULT_NOW_PLAYING = "ALCARADIO — 24/7 NONSTOP";

function AlcarciaRadio({ onOpenRadioPage }) {
  const {
    currentTrack,
    elapsed,
    duration,
    mode,
    hasLiveStream,
    externalRadioUrl,
    isPlaying,
    isLoading,
    error,
    volume,
    isMuted,
    togglePlay,
    resync,
    setVolume,
    toggleMute,
  } = useRadio();

  const radioHref = externalRadioUrl || "/radio";
  const isExternal = Boolean(externalRadioUrl);

  const handleOpenRadio = (e) => {
    if (isExternal || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onOpenRadioPage();
  };

  let statusLabel = "STANDBY";
  let statusClass = "radio-status--idle";
  if (isLoading) {
    statusLabel = "TUNING";
    statusClass = "radio-status--connecting";
  } else if (isPlaying && mode === "live") {
    statusLabel = "LIVE";
    statusClass = "radio-status--live";
  } else if (isPlaying) {
    statusLabel = "ON AIR";
    statusClass = "radio-status--fallback";
  }

  const trackLabel = error
    ? error
    : currentTrack
      ? currentTrack.artist
        ? `${currentTrack.artist} — ${currentTrack.title}`
        : currentTrack.title
      : DEFAULT_NOW_PLAYING;

  return (
    <section
      className="alcarcia-radio"
      aria-label="Alcaradio 24/7 player"
    >
      <div className="radio-controls">
        <button
          type="button"
          className={`radio-play-btn${isPlaying ? " is-playing" : ""}`}
          onClick={togglePlay}
          aria-pressed={isPlaying}
          aria-label={isPlaying ? "Pause Alcaradio" : "Play Alcaradio"}
        >
          <span className="radio-play-icon" aria-hidden="true">
            {isLoading ? "…" : isPlaying ? "❚❚" : "▶"}
          </span>
          <span className="radio-play-label">
            {isLoading ? "SYNC" : isPlaying ? "PAUSE" : "PLAY"}
          </span>
        </button>
      </div>

      <div className="radio-info">
        <span className="radio-brand">ALCARADIO</span>
        <span
          className={`radio-status ${statusClass}`}
          role="status"
          aria-live="polite"
        >
          <span className="radio-status-dot" aria-hidden="true" />
          <span className="radio-status-text">{statusLabel}</span>
        </span>
        <span className="radio-now-playing" title={trackLabel}>
          {trackLabel}
        </span>
        {mode === "fallback" && duration > 0 && (
          <span className="radio-time">
            {formatTime(elapsed)} / {formatTime(duration)}
          </span>
        )}
        {hasLiveStream && mode === "fallback" && isPlaying && (
          <button
            type="button"
            className="radio-return-live"
            onClick={resync}
          >
            LIVE
          </button>
        )}
        <a
          href={radioHref}
          className="radio-page-link"
          onClick={handleOpenRadio}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          title="Abrir página de radio y tracklist"
        >
          <span className="radio-link-text">TRACKLIST</span>
          <span className="radio-link-arrow" aria-hidden="true">↗</span>
        </a>
      </div>

      <div className="radio-volume">
        <button
          type="button"
          className="radio-mute-btn"
          onClick={toggleMute}
          aria-pressed={isMuted}
          aria-label={isMuted || volume === 0 ? "Unmute radio" : "Mute radio"}
        >
          {isMuted || volume === 0 ? "MUTE" : "VOL"}
        </button>
        <input
          type="range"
          className="radio-volume-slider"
          min="0"
          max="1"
          step="0.02"
          value={isMuted ? 0 : volume}
          onChange={(e) => setVolume(e.target.value)}
          aria-label="Radio volume"
        />
      </div>
    </section>
  );
}

export default AlcarciaRadio;
