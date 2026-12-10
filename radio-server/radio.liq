# Alcarcia Radio - Liquidsoap 2.2+ nonstop autodj (ZimaBlade / Intel Celeron)

settings.log.stdout.set(true)
settings.log.level.set(3)

source_password = environment.get(
  default="CHANGE_ME_SOURCE_PASSWORD",
  "ICECAST_SOURCE_PASSWORD"
)

state_file = environment.get(
  default="/state/tracklist.json",
  "RADIO_STATE_FILE"
)

# Seconds between Liquidsoap starting a track and listeners hearing it
# (Icecast burst-on-connect + browser buffer). Shifts started_at so the web progress bar matches the audio.
stream_delay = float_of_string(
  default=3.,
  environment.get(default="3", "RADIO_STREAM_DELAY")
)

audio_exts = ["mp3", "flac", "ogg", "opus", "wav", "m4a", "aac", "aif", "aiff"]
# Must match LIVE_UPCOMING_LIMIT in src/radio/RadioContext.jsx
upcoming_limit = 4
history_limit = 1
meta_cache_size = 32

def is_audio_file(f) =
  if file.is_directory(f) then
    false
  else
    ext = string.case(lower=true, file.extension(leading_dot=false, f))
    list.mem(ext, audio_exts)
  end
end

def scan_music() =
  files = file.ls(absolute=true, recursive=true, "/music")
  list.filter(is_audio_file, files)
end

# Helpers to normalize Artist / Title metadata (strip vinyl/track prefixes, mastering suffixes, label prefixes)
def trim(s) =
  s = r/^\s+/.replace(fun(_) -> "", s)
  r/\s+$/.replace(fun(_) -> "", s)
end

def clean_spaces(s) =
  s = r/\s+\)/g.replace(fun(_) -> ")", s)
  s = r/\(\s+/g.replace(fun(_) -> "(", s)
  s = r/\s\s+/g.replace(fun(_) -> " ", s)
  trim(s)
end

def strip_mastering_suffix(s) =
  s = r/_MST[A-Za-z0-9_]*$/i.replace(fun(_) -> "", s)
  s = r/\s*[-_]\s*MSTD?$/i.replace(fun(_) -> "", s)
  clean_spaces(s)
end

def strip_track_prefix(s) =
  orig = clean_spaces(s)
  # Vinyl side + optional catalog code: "A1 ", "B2 - ", "A1_PM005_"
  c1 = clean_spaces(r/^[A-Da-d][0-9]+([_-][A-Za-z][A-Za-z]+[0-9]+)?(\s*-\s*|[\s._]+)/.replace(fun(_) -> "", orig))
  s1 = if c1 != "" then c1 else orig end
  # Numeric track prefix: "1. ", "01 - ", "01-", "01 " (zero-padded only when followed by a bare space,
  # so "4 Hero", "2 Bad Mice", "16 Bit Lolitas" or "99 Luftballons" survive; also keeps "10AgeRiots", "4R5", "01.")
  c2 = clean_spaces(r/^([0-9]{1,2}(\.\s*|\s*-\s*)|0[0-9]\s+)/.replace(fun(_) -> "", s1))
  if c2 != "" then c2 else s1 end
end

# Require at least 2 letters so single-letter artist aliases like "Z-3003" are not treated as catalog codes
def is_catalog_code(s) =
  r/^[A-Za-z]{2,12}[-_]?[0-9]{2,4}$/.test(trim(s))
end

def is_generic_artist(s) =
  low = string.case(lower=true, trim(s))
  low == "" or
  low == "va" or
  low == "v.a." or
  low == "v/a" or
  low == "various" or
  low == "various artists" or
  low == "alcatapes" or
  low == "polymorphism" or
  low == "polymorphism records" or
  low == "otros" or
  low == "unknown" or
  low == "unknown artist" or
  is_catalog_code(low)
end

def is_version_suffix(s) =
  t = trim(s)
  r/(^|\s)(original\s+mix|extended\s+mix|club\s+mix|radio\s+edit|dub\s+mix|vocal\s+mix|instrumental|acoustic|live|demo|vip|bonus\s+track|remaster(ed)?|re-?edit|remix|rmx|rework|dub|edit|version|mix|bootleg)$/i.test(t) or
  r/^(pt\.?|part|vol\.?|side|chapter|cap.?tulo)\s*[0-9ivx]+$/i.test(t) or
  r/^[0-9]+$/.test(t)
end

def split_dash_parts(s) =
  parts = r/\s+(?:-|–|—)\s+/.split(s)
  if list.length(parts) >= 2 then
    parts
  else
    r/_-_/.split(s)
  end
end

def folder_artist(filepath) =
  parent = path.basename(path.dirname(filepath))
  parts = split_dash_parts(parent)
  if list.length(parts) >= 2 then
    first = clean_spaces(list.hd(default="", parts))
    if not is_generic_artist(first) then
      first
    elsif list.length(parts) >= 3 then
      second = clean_spaces(list.hd(default="", list.tl(parts)))
      if not is_generic_artist(second) then second else "" end
    else
      ""
    end
  else
    ""
  end
end

def file_artist_title(filepath) =
  base = path.remove_extension(path.basename(filepath))
  cleaned = strip_track_prefix(strip_mastering_suffix(base))
  parts = split_dash_parts(cleaned)
  if list.length(parts) >= 2 then
    first = clean_spaces(list.hd(default="", parts))
    rest = list.tl(parts)
    second = clean_spaces(list.hd(default="", rest))
    if is_catalog_code(first) and list.length(rest) >= 2 then
      {
        artist = clean_spaces(list.hd(default="", rest)),
        title = clean_spaces(strip_track_prefix(string.concat(separator=" - ", list.tl(rest))))
      }
    elsif is_catalog_code(first) then
      {
        artist = "",
        title = clean_spaces(strip_track_prefix(string.concat(separator=" - ", rest)))
      }
    elsif list.length(parts) >= 3 and r/^([A-Da-d][0-9]+|[0-9]{1,2})[\s._-]/.test(clean_spaces(list.hd(default="", list.tl(rest)))) then
      # Bandcamp export format: "Artist - Album - 01 Track.mp3"
      {
        artist = first,
        title = clean_spaces(strip_track_prefix(string.concat(separator=" - ", list.tl(rest))))
      }
    elsif list.length(parts) == 2 and is_version_suffix(second) and not r/^[0-9]{3,4}$/.test(second) then
      # "Track - Extended Mix.mp3" has no artist; "Artist - 1999.mp3" does (year/number titles)
      { artist = "", title = cleaned }
    else
      {
        artist = first,
        title = clean_spaces(strip_track_prefix(string.concat(separator=" - ", rest)))
      }
    end
  else
    { artist = "", title = cleaned }
  end
end

def clean_artist_title(filepath, raw_artist, raw_title) =
  raw_artist = trim(raw_artist)
  raw_title = trim(raw_title)

  dirty_tag = (
    raw_title == "" or
    r/^[A-Da-d][0-9]+[\s._-]\S/.test(raw_artist) or
    r/^[A-Da-d][0-9]+[\s._-]\S/.test(raw_title) or
    r/^([0-9]{1,2}(\.\s*|\s*-\s*)|0[0-9]\s+)\S/.test(raw_title)
  )

  artist = ref("")
  title = ref("")

  if dirty_tag then
    parsed = file_artist_title(filepath)
    artist := parsed.artist
    title := parsed.title
  else
    artist := clean_spaces(strip_track_prefix(raw_artist))
    title := clean_spaces(strip_track_prefix(strip_mastering_suffix(raw_title)))
  end

  # If title encodes "Artist - Track" (e.g. guest/split/VA tracks),
  # promote the embedded artist unless the right-hand side is a mix/version suffix.
  # Only "Artist - Track" or "Artist - Track - <version>" qualify: longer chains like
  # "Track - Live at X - 2001" are ambiguous and kept as title.
  t_parts = split_dash_parts(title())
  n_parts = list.length(t_parts)
  if n_parts >= 2 then
    left = clean_spaces(list.hd(default="", t_parts))
    rest = list.tl(t_parts)
    second = clean_spaces(list.hd(default="", rest))
    last = clean_spaces(list.hd(default="", list.rev(t_parts)))
    right = clean_spaces(string.concat(separator=" - ", rest))
    promote = (n_parts == 2 and not is_version_suffix(second)) or
              (n_parts == 3 and is_version_suffix(last) and not is_version_suffix(second))
    if left != "" and right != "" and promote then
      if is_generic_artist(left) then
        title := right
      else
        artist := left
        title := right
      end
    end
  end

  # If artist is missing or a generic label/VA placeholder, recover from filename then folder
  if is_generic_artist(artist()) then
    fp = file_artist_title(filepath)
    if not is_generic_artist(fp.artist) then
      artist := fp.artist
    else
      fa = folder_artist(filepath)
      if not is_generic_artist(fa) then
        artist := fa
      else
        artist := ""
      end
    end
  end

  {
    artist = clean_spaces(strip_track_prefix(artist())),
    title = clean_spaces(strip_mastering_suffix(title()))
  }
end

def drop_through(target, items) =
  found = ref(false)
  rest = ref([])
  list.iter(fun(x) -> begin
    if found() then
      rest := list.append(rest(), [x])
    elsif x == target then
      found := true
    end
  end, items)
  if found() then rest() else items end
end

def str_cmp(a, b) =
  if a < b then -1 elsif a > b then 1 else 0 end
end

# Elements of sorted list `a` missing from sorted list `b` (linear merge walk, no O(n^2) list.mem)
def sorted_diff(a, b) =
  rest_b = ref(b)
  out = ref([])
  list.iter(fun(x) -> begin
    while rest_b() != [] and list.hd(default="", rest_b()) < x do
      rest_b := list.tl(rest_b())
    end
    if list.hd(default="", rest_b()) != x then
      out := [x, ...out()]
    end
  end, a)
  out()
end

library_files = ref([])
total_tracks = ref(0)
queue = ref([])
in_flight = ref([])
current_file = ref("")
current_list = ref([])
history_list = ref([])
pending_added = ref([])
pending_removed = ref([])
state_dirty = ref(true)
meta_cache = ref([])

def mark_dirty() =
  state_dirty := true
end

# Rescan /music. Files added/removed since the previous scan are handed to the
# player thread (applied in next_track) so new music enters the current cycle
# instead of waiting for the whole shuffled library to finish.
def refresh_library() =
  files = list.sort(str_cmp, scan_music())
  old = library_files()
  library_files := files
  total_tracks := list.length(files)
  if old != [] then
    added = sorted_diff(files, old)
    removed = sorted_diff(old, files)
    if added != [] then
      pending_added := list.append(pending_added(), added)
    end
    if removed != [] then
      pending_removed := list.append(pending_removed(), removed)
    end
    log("Library rescan: #{total_tracks()} tracks (+#{list.length(added)} / -#{list.length(removed)})")
  else
    log("Loaded #{total_tracks()} audio tracks from /music")
  end
  mark_dirty()
end

def apply_library_changes() =
  added = pending_added()
  removed = pending_removed()
  if added != [] or removed != [] then
    pending_added := []
    pending_removed := []
    q = if removed == [] then queue() else list.filter(fun(f) -> not list.mem(f, removed), queue()) end
    queue := if added == [] then q else list.shuffle(list.append(q, added)) end
  end
end

# Append a new shuffled cycle when the queue runs low. Tracks still pending or
# on air from the current cycle go to the end of the next one, so the cycle
# boundary never repeats a track back-to-back.
def ensure_queue() =
  if list.length(queue()) < upcoming_limit + 4 then
    if library_files() == [] then
      refresh_library()
    end
    lib = library_files()
    if lib != [] then
      # Last few tracks before the boundary (at most half the library, so small
      # libraries still have "fresh" tracks to open the next cycle with)
      lib_len = list.length(lib)
      hold_n = if lib_len / 2 < upcoming_limit + 4 then lib_len / 2 else upcoming_limit + 4 end
      tail = [current_file(), ...list.append(in_flight(), queue())]
      recent = list.prefix(hold_n, list.rev(tail))
      fresh = list.filter(fun(f) -> not list.mem(f, recent), lib)
      held = list.filter(fun(f) -> list.mem(f, recent), lib)
      next_cycle =
        if fresh == [] then
          list.shuffle(lib)
        else
          list.append(list.shuffle(fresh), list.shuffle(held))
        end
      queue := list.append(queue(), next_cycle)
    end
  end
end

def build_track_meta(fname) =
  m = file.metadata(fname)
  cleaned = clean_artist_title(fname, m["artist"], m["title"])
  dur = request.duration(fname) ?? 0.

  {
    title = cleaned.title,
    artist = cleaned.artist,
    duration = dur
  }
end

# Small LRU so upcoming tracks are not re-decoded for duration on every state write
def get_meta(fname) =
  found = ref(false)
  value = ref({title = "", artist = "", duration = 0.})
  list.iter(fun(e) -> begin
    if not found() and fst(e) == fname then
      found := true
      value := snd(e)
    end
  end, meta_cache())
  if found() then
    value()
  else
    meta = build_track_meta(fname)
    meta_cache := list.prefix(meta_cache_size, [(fname, meta), ...meta_cache()])
    meta
  end
end

# Single serialized writer: callers only flag the state as dirty, so writes never
# race on the tmp file and an older snapshot can never overwrite a newer one.
def write_state() =
  if state_dirty() then
    state_dirty := false
    cur_snap = current_list()
    upcoming_files = list.prefix(upcoming_limit, list.append(in_flight(), queue()))
    upcoming_entries = list.map(get_meta, upcoming_files)

    j = json()
    if cur_snap != [] then
      j.add("now_playing", list.hd(cur_snap))
    end
    j.add("upcoming", upcoming_entries)
    j.add("history", history_list())
    j.add("total_tracks", total_tracks())
    j.add("updated_at", time())

    try
      tmp_file = "#{state_file}.tmp"
      file.write(
        data=json.stringify(j),
        perms=0o644,
        tmp_file
      )
      file.move(force=true, tmp_file, state_file)
    catch err do
      log("Could not write live tracklist state: #{err}")
    end
  end
end

def next_track() =
  apply_library_changes()
  ensure_queue()
  if queue() == [] then
    null()
  else
    fname = list.hd(default="", queue())
    queue := list.tl(queue())
    if fname == "" then
      null()
    else
      in_flight := list.append(in_flight(), [fname])
      ensure_queue()
      mark_dirty()
      request.create(fname)
    end
  end
end

# Initial library scan & hourly lightweight refresh (no inotify watches on ZimaBlade)
refresh_library()
ensure_queue()
thread.run(fast=false, delay=3600., every=3600., refresh_library)
thread.run(fast=false, every=1., write_state)

# Dynamic shuffled queue with 1-track prefetch
music = request.dynamic(id="alcarcia_dj", prefetch=1, retry_delay=2., next_track)

# Update live tracklist (now playing + upcoming + history) on every track start.
# Must stay on the request source: on Liquidsoap 2.2.5 on_track after crossfade()
# only fires for the first track. started_at is shifted by stream_delay to account
# for the crossfade/listener buffering.
music.on_track(fun(m) -> begin
  fname = m["filename"]
  if fname != "" then
    if current_list() != [] then
      prev = list.hd(current_list())
      history_list := list.prefix(history_limit, [prev, ...history_list()])
    end

    in_flight := drop_through(fname, in_flight())
    current_file := fname
    meta = get_meta(fname)
    current_list := [{
      title = meta.title,
      artist = meta.artist,
      duration = meta.duration,
      started_at = time() + stream_delay
    }]
    mark_dirty()
  end
end)

# Normalize Icecast stream metadata to clean Artist + Title
def normalize_metadata(m) =
  cleaned = clean_artist_title(m["filename"], m["artist"], m["title"])
  [("artist", cleaned.artist), ("title", cleaned.title)]
end

radio = metadata.map(update=true, normalize_metadata, music)

# Smooth 3-second crossfade between tracks
radio = crossfade(duration=3.0, fade_in=1.5, fade_out=1.5, radio)

# Never drop the Icecast mount even if a file fails to decode
radio = mksafe(radio)

# Stream MP3 192kbps to Icecast /stream (universal native HTML5 <audio> support incl. Safari/iOS)
output.icecast(
  %mp3(bitrate=192, samplerate=44100, stereo=true),
  host="icecast",
  port=8000,
  password=source_password,
  mount="/stream",
  name="Alcarcia Radio",
  description="Alcarcia Radio - 24/7 Nonstop",
  genre="Electronic",
  url="https://www.alcarcia.com",
  encoding="UTF-8",
  public=false,
  radio
)

# Optional OGG Vorbis alternative (note: Safari/iOS does not support native OGG in <audio>):
# output.icecast(
#   %vorbis(quality=0.6, samplerate=44100, channels=2),
#   host="icecast",
#   port=8000,
#   password=source_password,
#   mount="/stream.ogg",
#   name="Alcarcia Radio",
#   description="Alcarcia Radio - 24/7 Nonstop",
#   genre="Electronic",
#   url="https://www.alcarcia.com",
#   encoding="UTF-8",
#   public=false,
#   radio
# )
