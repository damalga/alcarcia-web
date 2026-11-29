import { formatTime, useRadio } from "../radio/RadioContext";

function RadioPage({ isRadioSubdomain, onBackHome }) {
  const {
    playlist,
    playlistLoaded,
    schedule,
    currentTrack,
    currentIndex,
    elapsed,
    duration,
    totalDuration,
    mode,
    hasLiveStream,
    listeners,
    liveHistory,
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

  const homeHref = isRadioSubdomain
    ? typeof window !== "undefined" &&
      (window.location.hostname === "radio.localhost" ||
        window.location.hostname.endsWith(".localhost"))
      ? `${window.location.protocol}//${window.location.hostname.replace(/^radio\./, "")}${window.location.port ? `:${window.location.port}` : ""}/`
      : "https://www.alcarcia.com/"
    : "/";
  const progressPct =
    mode === "fallback" && duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;

  const handleBack = (e) => {
    if (isRadioSubdomain || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onBackHome();
  };

  return (
    <div className="radio-page">
      <header className="radio-page__header">
        <section className="section-1">
          <h1>Alcaradio</h1>
          <p className="radio-page__mode">
            <span
              className={`radio-dot ${isPlaying ? (mode === "live" ? "is-live" : "is-on-air") : ""}`}
              aria-hidden="true"
            />
            <span className="radio-page__mode-text">
              {mode === "live"
                ? `LIVE STREAM${listeners !== null ? ` · ${listeners} LISTENING` : ""}`
                : "24/7 ARCHIVE ROTATION"}
            </span>
          </p>
          <a href={homeHref} className="radio-page__back" onClick={handleBack}>
            ← ALCARCIA.COM
          </a>
        </section>
      </header>

      <main className="radio-page__main">
        <section className="radio-deck">
          <div className="radio-deck__cover-wrap">
            <img
              src={currentTrack?.cover || "/img/webp/cover6.webp"}
              alt={currentTrack?.album || "Alcarcia Radio cover"}
              className="radio-deck__cover"
            />
            <span className="radio-deck__tag">
              {isLoading ? "CONNECTING" : isPlaying ? "ON AIR" : "STANDBY"}
            </span>
          </div>

          <div className="radio-deck__info">
            <p className="radio-deck__eyebrow">NOW PLAYING</p>
            <h2 className="radio-deck__title">{currentTrack?.title || "Cargando emisión…"}</h2>
            <p className="radio-deck__artist">
              {currentTrack?.artist || "Alcarcia"}
              {currentTrack?.album ? ` — ${currentTrack.album}` : ""}
            </p>

            <div className="radio-deck__controls">
              <button
                type="button"
                className={`radio-deck__play ${isPlaying ? "is-playing" : ""}`}
                onClick={togglePlay}
              >
                {isLoading ? "SYNCING…" : isPlaying ? "❚❚ PAUSE" : "▶ TUNE IN"}
              </button>

              <button
                type="button"
                className="radio-deck__action"
                onClick={resync}
                title="Resynchronize with live clock / stream"
              >
                ↻ {hasLiveStream ? "RECONNECT LIVE" : "SYNC LIVE"}
              </button>

              <div className="radio-deck__volume">
                <button
                  type="button"
                  className="radio-deck__mute"
                  onClick={toggleMute}
                  aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
                >
                  {isMuted || volume === 0 ? "MUTED" : `VOL ${Math.round(volume * 100)}%`}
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

            {error && <p className="radio-deck__error">{error}</p>}

            <div className="radio-deck__timeline">
              <div className="radio-deck__bar">
                <div
                  className={`radio-deck__bar-fill ${mode === "live" && isPlaying ? "is-live" : ""}`}
                  style={{ width: mode === "live" ? "100%" : `${progressPct}%` }}
                />
              </div>
              <div className="radio-deck__times">
                <span>{mode === "fallback" ? formatTime(elapsed) : "LIVE"}</span>
                <span>
                  {mode === "fallback" && duration > 0
                    ? formatTime(duration)
                    : `CYCLE ${formatTime(totalDuration)}`}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="radio-tracklist">
          <div className="radio-tracklist__head">
            <h3>{mode === "live" ? "LIVE LOG & ARCHIVE TRACKLIST" : "TRACKLIST & ROTATION"}</h3>
            <span className="radio-tracklist__summary">
              {playlist.length} TRACKS · {formatTime(totalDuration)} LOOP
            </span>
          </div>

          {mode === "live" && liveHistory.length > 0 && (
            <div className="radio-history">
              <h4>RECENTLY ON LIVE STREAM</h4>
              <ol className="radio-history__list">
                {liveHistory.map((item, idx) => (
                  <li key={`${item.key}-${item.startedAt}`} className={idx === 0 ? "is-current" : ""}>
                    <span className="radio-history__title">{item.title}</span>
                    <span className="radio-history__artist">{item.artist}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {!playlistLoaded ? (
            <p className="radio-tracklist__empty">Cargando tracklist…</p>
          ) : playlist.length === 0 ? (
            <p className="radio-tracklist__empty">No hay pistas configuradas en la rotación.</p>
          ) : (
            <ol className="radio-tracklist__items">
              {playlist.map((track, idx) => {
                const isCurrent = mode === "fallback" && idx === currentIndex;
                const sched = schedule.find((s) => s.playlistIndex === idx);
                return (
                  <li
                    key={track.id || track.src}
                    className={`radio-track ${isCurrent ? "is-current" : ""}`}
                  >
                    <span className="radio-track__num">
                      {isCurrent ? (
                        <span className={`radio-eq ${isPlaying ? "is-playing" : ""}`} aria-label="On air">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        String(idx + 1).padStart(2, "0")
                      )}
                    </span>

                    <div className="radio-track__main">
                      <span className="radio-track__title">{track.title}</span>
                      <span className="radio-track__album">
                        {track.artist} · {track.album}
                      </span>
                    </div>

                    <span className="radio-track__eta">
                      {isCurrent
                        ? "ON AIR"
                        : mode === "fallback" && sched && sched.startsIn > 0
                          ? `+${formatTime(sched.startsIn)}`
                          : "ARCHIVE"}
                    </span>

                    <span className="radio-track__dur">{formatTime(track.duration)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>
    </div>
  );
}

export default RadioPage;
