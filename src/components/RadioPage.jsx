import { formatTime, useRadio } from "../radio/RadioContext";

function formatClockTime(timestampMs) {
  if (!timestampMs) return "PLAYED";
  try {
    return new Date(timestampMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "PLAYED";
  }
}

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
    hasLiveTracklist,
    listeners,
    liveUpcoming,
    liveHistory,
    liveTotalTracks,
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

  const hasTrackProgress = duration > 0;
  const progressPct = hasTrackProgress ? Math.min(100, (elapsed / duration) * 100) : 0;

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
                  style={{
                    width: hasTrackProgress
                      ? `${progressPct}%`
                      : mode === "live"
                        ? "100%"
                        : "0%",
                  }}
                />
              </div>
              <div className="radio-deck__times">
                <span>
                  {hasTrackProgress
                    ? formatTime(elapsed)
                    : mode === "live"
                      ? "LIVE"
                      : formatTime(elapsed)}
                </span>
                <span>
                  {hasTrackProgress
                    ? formatTime(duration)
                    : mode === "live"
                      ? liveTotalTracks
                        ? `${liveTotalTracks} TRACKS · 24/7`
                        : "24/7 NONSTOP"
                      : `CYCLE ${formatTime(totalDuration)}`}
                </span>
              </div>
            </div>
          </div>
        </section>

        {mode === "live" ? (
          <section className="radio-tracklist">
            <div className="radio-tracklist__head">
              <h3>ON AIR &amp; UP NEXT</h3>
              <span className="radio-tracklist__summary">
                {hasLiveTracklist
                  ? liveTotalTracks
                    ? `${liveTotalTracks} TRACKS IN ROTATION`
                    : `${liveUpcoming.length + 1} IN QUEUE`
                  : "LIVE STREAM"}
              </span>
            </div>

            <ol className="radio-tracklist__items">
              <li className="radio-track is-current">
                <span className="radio-track__num">
                  <span className={`radio-eq ${isPlaying ? "is-playing" : ""}`} aria-label="On air">
                    <i />
                    <i />
                    <i />
                  </span>
                </span>

                <div className="radio-track__main">
                  <span className="radio-track__title">
                    {currentTrack?.title || "Alcarcia Radio Live"}
                  </span>
                  <span className="radio-track__album">
                    {currentTrack?.artist || "Alcarcia"}
                    {currentTrack?.album ? ` · ${currentTrack.album}` : ""}
                  </span>
                </div>

                <span className="radio-track__eta">ON AIR</span>

                <span className="radio-track__dur">
                  {duration > 0 ? formatTime(duration) : "LIVE"}
                </span>
              </li>

              {liveUpcoming.map((track, idx) => (
                <li
                  key={`up-${idx}-${track.artist}-${track.title}`}
                  className="radio-track"
                >
                  <span className="radio-track__num">
                    {String(idx + 2).padStart(2, "0")}
                  </span>

                  <div className="radio-track__main">
                    <span className="radio-track__title">{track.title}</span>
                    <span className="radio-track__album">
                      {track.artist}
                      {track.album ? ` · ${track.album}` : ""}
                    </span>
                  </div>

                  <span className="radio-track__eta">
                    {track.startsIn ? `+${formatTime(track.startsIn)}` : "UP NEXT"}
                  </span>

                  <span className="radio-track__dur">
                    {track.duration > 0 ? formatTime(track.duration) : "—"}
                  </span>
                </li>
              ))}
            </ol>

            {liveHistory.length > 0 && (
              <>
                <div className="radio-tracklist__subhead">
                  <h4>RECENTLY PLAYED</h4>
                  <span className="radio-tracklist__summary">
                    {liveHistory.length} {liveHistory.length === 1 ? "TRACK" : "TRACKS"}
                  </span>
                </div>
                <ol className="radio-tracklist__items">
                  {liveHistory.map((item, idx) => (
                    <li
                      key={`hist-${idx}-${item.startedAt || idx}-${item.title}`}
                      className="radio-track radio-track--history"
                    >
                      <span className="radio-track__num">
                        −{String(idx + 1).padStart(2, "0")}
                      </span>

                      <div className="radio-track__main">
                        <span className="radio-track__title">{item.title}</span>
                        <span className="radio-track__album">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </div>

                      <span className="radio-track__eta">
                        {formatClockTime(item.startedAt)}
                      </span>

                      <span className="radio-track__dur">
                        {item.duration > 0 ? formatTime(item.duration) : "—"}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}

            {!hasLiveTracklist && liveHistory.length === 0 && (
              <p className="radio-tracklist__empty">
                La cola en directo y el historial reciente se actualizarán automáticamente con cada pista.
              </p>
            )}
          </section>
        ) : (
          <section className="radio-tracklist">
            <div className="radio-tracklist__head">
              <h3>TRACKLIST &amp; ROTATION</h3>
              <span className="radio-tracklist__summary">
                {playlist.length} TRACKS · {formatTime(totalDuration)} LOOP
              </span>
            </div>

            {!playlistLoaded ? (
              <p className="radio-tracklist__empty">Cargando tracklist…</p>
            ) : playlist.length === 0 ? (
              <p className="radio-tracklist__empty">No hay pistas configuradas en la rotación.</p>
            ) : (
              <ol className="radio-tracklist__items">
                {playlist.map((track, idx) => {
                  const isCurrent = idx === currentIndex;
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
                          : sched && sched.startsIn > 0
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
        )}
      </main>
    </div>
  );
}

export default RadioPage;
