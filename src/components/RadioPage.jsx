import { useEffect } from "react";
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

function renderTrackLine(title, artist) {
  const cleanTitle = title || "Alcarcia Radio Live";
  const cleanArtist = artist || "";
  const fullLabel = cleanArtist ? `${cleanTitle} - ${cleanArtist}` : cleanTitle;
  return (
    <div className="radio-track__main" title={fullLabel}>
      <span className="radio-track__title">{cleanTitle}</span>
      {cleanArtist && (
        <>
          <span className="radio-track__sep" aria-hidden="true"> - </span>
          <span className="radio-track__artist">{cleanArtist}</span>
        </>
      )}
    </div>
  );
}

function RadioPage({ isRadioSubdomain, onBackHome }) {
  const {
    playlist,
    playlistLoaded,
    schedule,
    currentTrack,
    elapsed,
    duration,
    totalDuration,
    mode,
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
    setVolume,
    toggleMute,
    registerViewer,
  } = useRadio();

  // Keep the live tracklist polling while this page is open, even if paused
  useEffect(() => registerViewer(), [registerViewer]);

  const homeHref = isRadioSubdomain
    ? typeof window !== "undefined" &&
      (window.location.hostname === "radio.localhost" ||
        window.location.hostname.endsWith(".localhost"))
      ? `${window.location.protocol}//${window.location.hostname.replace(/^radio\./, "")}${window.location.port ? `:${window.location.port}` : ""}/`
      : "https://www.alcarcia.com/"
    : "/";

  const hasTrackProgress = duration > 0;
  const progressPct = hasTrackProgress ? Math.min(100, (elapsed / duration) * 100) : 0;
  const upcomingTracks = liveUpcoming.slice(0, 4);
  const lastPlayed = liveHistory.slice(0, 1);
  const fallbackTracks = schedule.slice(0, 10);

  const handleBack = (e) => {
    if (isRadioSubdomain || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onBackHome();
  };

  return (
    <div className="radio-page">
      <header className="radio-page__header">
        <section className="section-1">
          <a href={homeHref} className="radio-page__back" onClick={handleBack}>
            <span className="radio-page__back-arrow" aria-hidden="true">{"◀\uFE0E"}</span>ALCARCIA.COM
          </a>
          <p className="radio-page__mode">
            <span
              className={`radio-dot ${isPlaying ? (mode === "live" ? "is-live" : "is-on-air") : ""}`}
              aria-hidden="true"
            />
            <span className="radio-page__mode-text">
              {mode === "live"
                ? `LIVE STREAM${listeners !== null ? ` · ${listeners} LISTENING` : ""}`
                : "24/7 ARCHIVE LOOP"}
            </span>
          </p>
          <h1>Alcaradio</h1>
        </section>
      </header>

      <main className="radio-page__main">
        <section className="radio-deck">
          <div className="radio-deck__info">
            <p className="radio-deck__eyebrow">NOW PLAYING</p>
            <h2 className="radio-deck__title">{currentTrack?.title || "Cargando emisión…"}</h2>
            {currentTrack?.artist && (
              <p className="radio-deck__artist">{currentTrack.artist}</p>
            )}

            <div className="radio-deck__controls">
              <button
                type="button"
                className={`radio-deck__play ${isPlaying ? "is-playing" : ""}`}
                onClick={togglePlay}
              >
                <span className="radio-deck__play-icon" aria-hidden="true">
                  {isLoading ? "…" : isPlaying ? "❚❚" : "▶"}
                </span>
                <span className="radio-deck__play-label">
                  {isLoading ? "SYNCING" : isPlaying ? "PAUSE" : "TUNE IN"}
                </span>
              </button>

              <div className="radio-deck__volume">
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
              <h3>ON AIR</h3>
              <span className="radio-tracklist__summary">
                {hasLiveTracklist
                  ? liveTotalTracks
                    ? `${liveTotalTracks} TRACKS IN LOOP`
                    : `${upcomingTracks.length + 1} IN QUEUE`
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

                {renderTrackLine(currentTrack?.title, currentTrack?.artist)}

                <span className="radio-track__eta">ON AIR</span>

                <span className="radio-track__dur">
                  {duration > 0 ? formatTime(duration) : "LIVE"}
                </span>
              </li>
            </ol>

            {upcomingTracks.length > 0 && (
              <>
                <div className="radio-tracklist__subhead">
                  <h4>UP NEXT</h4>
                </div>
                <ol className="radio-tracklist__items">
                  {upcomingTracks.map((track, idx) => (
                    <li
                      key={`up-${idx}-${track.artist}-${track.title}`}
                      className="radio-track"
                    >
                      <span className="radio-track__num">
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                      {renderTrackLine(track.title, track.artist)}

                      <span className="radio-track__eta">
                        {track.startsIn ? `+${formatTime(track.startsIn)}` : "UP NEXT"}
                      </span>

                      <span className="radio-track__dur">
                        {track.duration > 0 ? formatTime(track.duration) : "—"}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}

            {lastPlayed.length > 0 && (
              <>
                <div className="radio-tracklist__subhead">
                  <h4>LAST PLAYED</h4>
                </div>
                <ol className="radio-tracklist__items">
                  {lastPlayed.map((item, idx) => (
                    <li
                      key={`hist-${idx}-${item.startedAt || idx}-${item.title}`}
                      className="radio-track radio-track--history"
                    >
                      <span className="radio-track__num">
                        −{String(idx + 1).padStart(2, "0")}
                      </span>

                      {renderTrackLine(item.title, item.artist)}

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

            {!hasLiveTracklist && lastPlayed.length === 0 && (
              <p className="radio-tracklist__empty">
                La cola en directo y el último tema reproducido se actualizarán automáticamente con cada pista.
              </p>
            )}
          </section>
        ) : (
          <section className="radio-tracklist">
            <div className="radio-tracklist__head">
              <h3>TRACKLIST &amp; LOOP</h3>
              <span className="radio-tracklist__summary">
                {playlist.length} TRACKS · {formatTime(totalDuration)} LOOP
              </span>
            </div>

            {!playlistLoaded ? (
              <p className="radio-tracklist__empty">Cargando tracklist…</p>
            ) : fallbackTracks.length === 0 ? (
              <p className="radio-tracklist__empty">No hay pistas configuradas en la rotación.</p>
            ) : (
              <ol className="radio-tracklist__items">
                {fallbackTracks.map((track, idx) => {
                  const isCurrent = track.isCurrent;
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

                      {renderTrackLine(track.title, track.artist)}

                      <span className="radio-track__eta">
                        {isCurrent
                          ? "ON AIR"
                          : track.startsIn > 0
                            ? `+${formatTime(track.startsIn)}`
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
