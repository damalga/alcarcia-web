import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const STREAM_URL = (import.meta.env.VITE_RADIO_STREAM_URL || "").trim();
const STATUS_URL = (import.meta.env.VITE_RADIO_STATUS_URL || "").trim();
const TRACKLIST_URL = (() => {
  const explicit = (import.meta.env.VITE_RADIO_TRACKLIST_URL || "").trim();
  if (explicit) return explicit;
  const base = STATUS_URL || STREAM_URL;
  if (!base) return "";
  try {
    return new URL("/live/tracklist.json", base).href;
  } catch {
    return "";
  }
})();
const EXTERNAL_RADIO_URL = (import.meta.env.VITE_RADIO_PAGE_URL || "").trim();
const PLAYLIST_URL = "/radio-fallback/playlist.json";
const DEFAULT_COVER = "/img/webp/cover6.webp";
const UPCOMING_LIMIT = 9;
const HISTORY_LIMIT = 1;

const RadioContext = createContext(null);

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getClockPosition(playlist, nowMs = Date.now()) {
  if (!playlist.length) {
    return { track: null, trackIndex: -1, offset: 0, totalDuration: 0 };
  }
  const totalDuration = playlist.reduce((acc, item) => acc + (Number(item.duration) || 0), 0);
  if (totalDuration <= 0) {
    return { track: playlist[0], trackIndex: 0, offset: 0, totalDuration: 0 };
  }

  let cursor = (nowMs / 1000) % totalDuration;
  for (let i = 0; i < playlist.length; i += 1) {
    const dur = Number(playlist[i].duration) || 0;
    if (cursor < dur || i === playlist.length - 1) {
      return {
        track: playlist[i],
        trackIndex: i,
        offset: Math.max(0, Math.min(cursor, Math.max(0, dur - 0.5))),
        totalDuration,
      };
    }
    cursor -= dur;
  }

  return { track: playlist[0], trackIndex: 0, offset: 0, totalDuration };
}

const CATALOG_CODE_RE = /^[A-Za-z]{1,12}[-_]?[0-9]{2,4}$/;
const GENERIC_ARTISTS = new Set([
  "",
  "va",
  "v.a.",
  "v/a",
  "various",
  "various artists",
  "alcatapes",
  "polymorphism",
  "polymorphism records",
  "unknown",
  "unknown artist",
]);
const VERSION_SUFFIX_RE =
  /(^|\s)(original\s+mix|extended\s+mix|club\s+mix|radio\s+edit|dub\s+mix|vocal\s+mix|instrumental|acoustic|live|demo|vip|bonus\s+track|remaster(ed)?|re-?edit|remix|rmx|rework|dub|edit|version|mix|bootleg)$/i;
const PART_SUFFIX_RE = /^(pt\.?|part|vol\.?|side|chapter|cap[ií]tulo)\s*[0-9ivx]+$/i;
const DASH_SEP_RE = /\s+(?:-|–|—)\s+/;

function isGenericArtist(value) {
  const low = String(value || "").trim().toLowerCase();
  return GENERIC_ARTISTS.has(low) || CATALOG_CODE_RE.test(low);
}

function isVersionSuffix(value) {
  const t = String(value || "").trim();
  return VERSION_SUFFIX_RE.test(t) || PART_SUFFIX_RE.test(t) || /^[0-9]+$/.test(t);
}

function splitDashParts(value) {
  const str = String(value || "").trim();
  const byDash = str.split(DASH_SEP_RE).map((s) => s.trim()).filter(Boolean);
  if (byDash.length >= 2) return byDash;
  const byUnderscore = str.split("_-_").map((s) => s.trim()).filter(Boolean);
  return byUnderscore.length >= 2 ? byUnderscore : [str];
}

export function resolveArtistTitle(rawArtist, rawTitle) {
  let artist = String(rawArtist || "").trim();
  let title = String(rawTitle || "").trim();

  // Promote embedded "Artist - Track" inside title (e.g. guest/split/VA tracks)
  // unless the right-hand side is a mix/version/part suffix.
  const parts = splitDashParts(title);
  if (parts.length >= 2) {
    const left = parts[0];
    const rest = parts.slice(1);
    const second = rest[0];
    const right = rest.join(" - ");
    if (left && right && !(parts.length === 2 && isVersionSuffix(second))) {
      if (isGenericArtist(left)) {
        title = right;
      } else {
        artist = left;
        title = right;
      }
    }
  }

  if (isGenericArtist(artist)) {
    artist = "";
  }

  return { artist, title };
}

function parseLiveStatus(payload) {
  if (!payload || typeof payload !== "object") return null;

  // Icecast /status-json.xsl format
  if (payload.icestats && payload.icestats.source) {
    const rawSource = Array.isArray(payload.icestats.source)
      ? payload.icestats.source[0]
      : payload.icestats.source;
    if (rawSource) {
      const fullTitle = String(rawSource.title || rawSource.yp_currently_playing || "").trim();
      const parts = splitDashParts(fullTitle);
      const initialArtist = parts.length > 1 ? parts[0] : "";
      const initialTitle = parts.length > 1 ? parts.slice(1).join(" - ") : fullTitle;
      const resolved = resolveArtistTitle(initialArtist, initialTitle);
      return {
        title: resolved.title || "Alcarcia Radio Live",
        artist: resolved.artist,
        listeners: typeof rawSource.listeners === "number" ? rawSource.listeners : null,
      };
    }
  }

  // AzuraCast /api/nowplaying format
  if (payload.now_playing?.song) {
    const song = payload.now_playing.song;
    const resolved = resolveArtistTitle(song.artist || "", song.title || song.text || "");
    return {
      title: resolved.title || "Alcarcia Radio Live",
      artist: resolved.artist,
      listeners: payload.listeners?.current ?? null,
    };
  }

  // Custom lightweight status JSON format
  if (payload.title) {
    const resolved = resolveArtistTitle(payload.artist || "", payload.title);
    return {
      title: resolved.title || "Alcarcia Radio Live",
      artist: resolved.artist,
      listeners: typeof payload.listeners === "number" ? payload.listeners : null,
    };
  }

  return null;
}

function toTimestampMs(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
}

function normalizeLiveTrack(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rawTitle = String(raw.title || "").trim();
  const rawArtist = String(raw.artist || "").trim();
  if (!rawTitle && !rawArtist) return null;

  const { artist, title } = resolveArtistTitle(rawArtist, rawTitle);
  const duration = Number(raw.duration);
  return {
    title: title || "Alcarcia Radio Live",
    artist,
    duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
    startedAt: toTimestampMs(raw.started_at ?? raw.startedAt),
  };
}

function parseLiveTracklist(payload) {
  if (!payload || typeof payload !== "object") return null;
  const nowPlaying = normalizeLiveTrack(payload.now_playing ?? payload.nowPlaying);
  const upcoming = Array.isArray(payload.upcoming)
    ? payload.upcoming.map(normalizeLiveTrack).filter(Boolean)
    : [];
  const history = Array.isArray(payload.history)
    ? payload.history.map(normalizeLiveTrack).filter(Boolean)
    : [];

  if (!nowPlaying && upcoming.length === 0 && history.length === 0) {
    return null;
  }

  const totalRaw = Number(payload.total_tracks ?? payload.totalTracks);
  return {
    nowPlaying,
    upcoming,
    history,
    totalTracks: Number.isFinite(totalRaw) && totalRaw > 0 ? Math.floor(totalRaw) : null,
    updatedAt: toTimestampMs(payload.updated_at ?? payload.updatedAt),
  };
}

export function RadioProvider({ children }) {
  const audioRef = useRef(null);
  const playingRef = useRef(false);
  const modeRef = useRef(STREAM_URL ? "live" : "fallback");
  const lastIndexRef = useRef(-1);

  const [playlist, setPlaylist] = useState([]);
  const [playlistLoaded, setPlaylistLoaded] = useState(false);
  const [mode, setMode] = useState(STREAM_URL ? "live" : "fallback");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [liveMeta, setLiveMeta] = useState(null);
  const [liveTracklist, setLiveTracklist] = useState(null);
  const [sessionLiveHistory, setSessionLiveHistory] = useState([]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Load fallback playlist.json once
  useEffect(() => {
    let active = true;
    fetch(PLAYLIST_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data)) {
          setPlaylist(
            data.map((item) => {
              const resolved = resolveArtistTitle(item.artist, item.title);
              return {
                ...item,
                title: resolved.title || item.title,
                artist: resolved.artist,
              };
            })
          );
        }
        setPlaylistLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setPlaylistLoaded(true);
        if (!STREAM_URL) {
          setError("No se pudo cargar la playlist de la radio.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // 1-second clock tick for live broadcast synchronization & tracklist display
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Poll live Icecast/AzuraCast status & Liquidsoap tracklist JSON when in live mode
  useEffect(() => {
    if ((!STATUS_URL && !TRACKLIST_URL) || mode !== "live") return undefined;

    let active = true;
    const pollTracklist = () => {
      if (!TRACKLIST_URL) return;
      fetch(TRACKLIST_URL, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json) return;
          const parsed = parseLiveTracklist(json);
          if (parsed) {
            setLiveTracklist(parsed);
          }
        })
        .catch(() => {
          // Keep last known tracklist silently (e.g. if server endpoint not yet deployed)
        });
    };

    const pollStatus = () => {
      if (!STATUS_URL) return;
      fetch(STATUS_URL, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json) return;
          const parsed = parseLiveStatus(json);
          if (!parsed) return;
          setLiveMeta(parsed);
          setSessionLiveHistory((prev) => {
            const key = `${parsed.artist} — ${parsed.title}`;
            if (prev[0]?.key === key) return prev;
            // Track changed on Icecast: immediately refresh server queue/history
            pollTracklist();
            return [{ key, ...parsed, startedAt: Date.now() }, ...prev].slice(0, HISTORY_LIMIT + 1);
          });
        })
        .catch(() => {
          // Keep last known metadata silently
        });
    };

    const pollAll = () => {
      pollStatus();
      pollTracklist();
    };

    pollAll();
    const id = window.setInterval(pollAll, 8000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [mode]);

  const clock = useMemo(() => getClockPosition(playlist, nowTick), [playlist, nowTick]);

  const liveNow = liveTracklist?.nowPlaying || null;
  const liveDuration = mode === "live" && liveNow?.duration > 0 ? liveNow.duration : 0;
  const liveElapsed =
    mode === "live" && liveDuration > 0 && liveNow?.startedAt
      ? Math.max(0, Math.min(liveDuration, (nowTick - liveNow.startedAt) / 1000))
      : 0;

  const currentTrack = useMemo(() => {
    if (mode === "live" && STREAM_URL) {
      return {
        id: "live",
        title: liveNow?.title || liveMeta?.title || "Alcarcia Radio Live",
        artist: liveNow?.artist || liveMeta?.artist || "",
        src: STREAM_URL,
        duration: liveDuration,
        cover: DEFAULT_COVER,
      };
    }
    if (!clock.track) return null;
    return {
      ...clock.track,
      cover: clock.track.cover || DEFAULT_COVER,
    };
  }, [mode, liveNow, liveMeta, liveDuration, clock.track]);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = "none";
      audio.volume = volume;
      audio.muted = isMuted;
      audioRef.current = audio;
    }
    return audioRef.current;
  }, [volume, isMuted]);

  const playFallbackAtClock = useCallback(
    async (options = {}) => {
      const { listOverride, forceIndex } = options;
      const list = listOverride || playlist;
      if (!list.length) {
        setError("Sin pistas disponibles en la radio.");
        setIsPlaying(false);
        setIsLoading(false);
        return;
      }

      const audio = ensureAudio();
      let pos;
      if (typeof forceIndex === "number" && list[forceIndex]) {
        pos = { track: list[forceIndex], trackIndex: forceIndex, offset: 0 };
      } else {
        pos = getClockPosition(list, Date.now());
      }
      if (!pos.track) return;
      lastIndexRef.current = pos.trackIndex;

      setMode("fallback");
      modeRef.current = "fallback";
      setError("");
      setIsLoading(true);

      const targetUrl = new URL(pos.track.src, window.location.origin).href;
      const needsLoad = audio.src !== targetUrl;

      const seekAndPlay = async () => {
        try {
          if (Number.isFinite(pos.offset) && pos.offset > 0) {
            const safeMax = Number.isFinite(audio.duration) ? Math.max(0, audio.duration - 0.5) : pos.offset;
            audio.currentTime = Math.min(pos.offset, safeMax);
          }
          await audio.play();
          setIsPlaying(true);
          setIsLoading(false);
        } catch (err) {
          setIsPlaying(false);
          setIsLoading(false);
          setError(err?.name === "NotAllowedError" ? "Pulsa Play para activar el audio." : "Error al reproducir el audio.");
        }
      };

      if (!needsLoad && audio.readyState >= 1) {
        await seekAndPlay();
        return;
      }

      audio.src = targetUrl;
      audio.load();

      await new Promise((resolve) => {
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          resolve();
        };
        const cleanup = () => {
          audio.removeEventListener("loadedmetadata", onReady);
          audio.removeEventListener("canplay", onReady);
          audio.removeEventListener("error", onErr);
        };
        audio.addEventListener("loadedmetadata", onReady, { once: true });
        audio.addEventListener("canplay", onReady, { once: true });
        audio.addEventListener("error", onErr, { once: true });
      });

      await seekAndPlay();
    },
    [playlist, ensureAudio]
  );

  const playLiveStream = useCallback(async () => {
    if (!STREAM_URL) {
      await playFallbackAtClock();
      return;
    }

    const audio = ensureAudio();
    setMode("live");
    modeRef.current = "live";
    setError("");
    setIsLoading(true);

    const sep = STREAM_URL.includes("?") ? "&" : "?";
    audio.src = `${STREAM_URL}${sep}t=${Date.now()}`;
    audio.load();

    try {
      await audio.play();
      setIsPlaying(true);
      setIsLoading(false);
    } catch {
      // Automatic fallback to clock-synced archive when live stream is offline
      await playFallbackAtClock();
    }
  }, [ensureAudio, playFallbackAtClock]);

  const play = useCallback(async () => {
    if (STREAM_URL && modeRef.current === "live") {
      await playLiveStream();
    } else {
      await playFallbackAtClock();
    }
  }, [playLiveStream, playFallbackAtClock]);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      if (modeRef.current === "live") {
        // Release live HTTP stream connection when paused
        audio.removeAttribute("src");
        audio.load();
      }
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (playingRef.current) {
      pause();
    } else {
      play();
    }
  }, [pause, play]);

  const resync = useCallback(() => {
    if (STREAM_URL) {
      modeRef.current = "live";
      setMode("live");
      playLiveStream();
    } else {
      playFallbackAtClock();
    }
  }, [playLiveStream, playFallbackAtClock]);

  const setVolume = useCallback((nextVol) => {
    const clamped = Math.max(0, Math.min(1, Number(nextVol)));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      if (clamped > 0) audioRef.current.muted = false;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  // Wire audio element events (ended -> next clock track, error -> fallback)
  useEffect(() => {
    const audio = ensureAudio();

    const handleEnded = () => {
      if (!playingRef.current) return;
      if (modeRef.current === "fallback" && playlist.length > 0 && lastIndexRef.current >= 0) {
        const nextIndex = (lastIndexRef.current + 1) % playlist.length;
        playFallbackAtClock({ forceIndex: nextIndex });
      } else {
        playFallbackAtClock();
      }
    };

    const handleError = () => {
      if (!playingRef.current) return;
      if (modeRef.current === "live") {
        playFallbackAtClock();
      } else {
        setIsLoading(false);
        setIsPlaying(false);
        setError("Error de red al cargar el audio.");
      }
    };

    const handleWaiting = () => {
      if (playingRef.current) setIsLoading(true);
    };

    const handlePlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
      setError("");
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("playing", handlePlaying);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("playing", handlePlaying);
    };
  }, [ensureAudio, playFallbackAtClock, playlist.length]);

  // Cleanup audio on provider unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }
    };
  }, []);

  // Update browser / OS Media Session metadata
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !currentTrack) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist || "Alcaradio",
        album: "Alcaradio",
        artwork: [
          {
            src: new URL(currentTrack.cover || DEFAULT_COVER, window.location.origin).href,
            sizes: "512x512",
            type: "image/webp",
          },
        ],
      });
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", pause);
    } catch {
      // Ignore MediaSession errors on unsupported browsers
    }
  }, [currentTrack, play, pause]);

  // Compute upcoming schedule offsets for the fallback tracklist view
  const schedule = useMemo(() => {
    if (!playlist.length || clock.trackIndex < 0) return [];
    const remainingCurrent = Math.max(
      0,
      (Number(playlist[clock.trackIndex]?.duration) || 0) - clock.offset
    );

    const items = [];
    let eta = 0;
    const count = Math.min(playlist.length, UPCOMING_LIMIT + 1);
    for (let step = 0; step < count; step += 1) {
      const idx = (clock.trackIndex + step) % playlist.length;
      const track = playlist[idx];
      items.push({
        ...track,
        playlistIndex: idx,
        isCurrent: step === 0,
        startsIn: step === 0 ? 0 : eta,
      });
      eta += step === 0 ? remainingCurrent : Number(track.duration) || 0;
    }
    return items;
  }, [playlist, clock.trackIndex, clock.offset]);

  // Compute upcoming live queue (max 9 upcoming + 1 on air = 10 total) with estimated ETAs
  const liveUpcoming = useMemo(() => {
    if (mode !== "live" || !liveTracklist?.upcoming?.length) return [];
    const remainingCurrent =
      liveDuration > 0 ? Math.max(0, liveDuration - liveElapsed) : 0;

    let eta = remainingCurrent;
    let canEstimate = remainingCurrent > 0;
    return liveTracklist.upcoming.slice(0, UPCOMING_LIMIT).map((track, idx) => {
      const startsIn = canEstimate && eta > 0 ? eta : null;
      if (canEstimate && track.duration > 0) {
        eta += track.duration;
      } else {
        canEstimate = false;
      }
      return {
        ...track,
        queueIndex: idx,
        startsIn,
      };
    });
  }, [mode, liveTracklist, liveDuration, liveElapsed]);

  // Server-persisted last played track when available; otherwise last track seen in this browser session
  const liveHistory = useMemo(() => {
    if (liveTracklist) {
      return liveTracklist.history.slice(0, HISTORY_LIMIT);
    }
    return sessionLiveHistory.slice(1, 1 + HISTORY_LIMIT);
  }, [liveTracklist, sessionLiveHistory]);

  const value = useMemo(
    () => ({
      playlist,
      playlistLoaded,
      schedule,
      currentTrack,
      currentIndex: clock.trackIndex,
      elapsed: mode === "fallback" ? clock.offset : liveElapsed,
      duration: mode === "fallback" ? Number(clock.track?.duration) || 0 : liveDuration,
      totalDuration: clock.totalDuration,
      mode,
      hasLiveStream: Boolean(STREAM_URL),
      hasLiveTracklist: Boolean(liveTracklist),
      externalRadioUrl: EXTERNAL_RADIO_URL,
      listeners: liveMeta?.listeners ?? null,
      liveUpcoming,
      liveHistory,
      liveTotalTracks: liveTracklist?.totalTracks ?? null,
      isPlaying,
      isLoading,
      error,
      volume,
      isMuted,
      play,
      pause,
      togglePlay,
      resync,
      setVolume,
      toggleMute,
    }),
    [
      playlist,
      playlistLoaded,
      schedule,
      currentTrack,
      clock.trackIndex,
      clock.offset,
      clock.track,
      clock.totalDuration,
      mode,
      liveElapsed,
      liveDuration,
      liveTracklist,
      liveMeta,
      liveUpcoming,
      liveHistory,
      isPlaying,
      isLoading,
      error,
      volume,
      isMuted,
      play,
      pause,
      togglePlay,
      resync,
      setVolume,
      toggleMute,
    ]
  );

  return <RadioContext.Provider value={value}>{children}</RadioContext.Provider>;
}

export function useRadio() {
  const ctx = useContext(RadioContext);
  if (!ctx) {
    throw new Error("useRadio must be used inside RadioProvider");
  }
  return ctx;
}
