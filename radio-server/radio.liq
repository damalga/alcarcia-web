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

audio_exts = ["mp3", "flac", "ogg", "opus", "wav", "m4a", "aac", "aif", "aiff"]
upcoming_limit = 4
history_limit = 1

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
  s = trim(s)
  # Vinyl side + optional catalog code: "A1 ", "B2 - ", "A1_PM005_"
  s = r/^[A-Da-d][0-9]+([_-][A-Za-z][A-Za-z]+[0-9]+)?(\s*-\s*|[\s._]+)/.replace(fun(_) -> "", s)
  # Numeric track prefix: "01. ", "01 - ", "01-", "01 " (preserves "10AgeRiots", "4R5")
  s = r/^[0-9][0-9]?(\.\s*|\s*-\s*|\s+)/.replace(fun(_) -> "", s)
  clean_spaces(s)
end

def folder_artist(filepath) =
  parent = path.basename(path.dirname(filepath))
  parts = r/\s+-\s+/.split(parent)
  if list.length(parts) >= 2 then
    cand = clean_spaces(list.hd(default="", parts))
    low = string.case(lower=true, cand)
    if low != "" and low != "va" and low != "various artists" and low != "alcatapes" then
      cand
    else
      ""
    end
  else
    ""
  end
end

def folder_album(filepath) =
  parent = clean_spaces(path.basename(path.dirname(filepath)))
  if parent == "" or parent == "music" or parent == "/" then
    "Alcarcia Radio"
  else
    parts = r/\s+-\s+/.split(parent)
    if list.length(parts) >= 2 then
      clean_spaces(string.concat(separator=" - ", list.tl(parts)))
    else
      parent
    end
  end
end

def clean_artist_title(filepath, raw_artist, raw_title) =
  raw_artist = trim(raw_artist)
  raw_title = trim(raw_title)

  dirty_tag = (
    raw_title == "" or
    r/^[A-Da-d][0-9]+[\s._-]/.test(raw_artist) or
    r/^[A-Da-d][0-9]+[\s._-]/.test(raw_title) or
    r/^[0-9][0-9]?(\.\s*|\s*-\s*|\s+)/.test(raw_title)
  )

  artist = ref("")
  title = ref("")

  if dirty_tag then
    base = path.remove_extension(path.basename(filepath))
    cleaned = strip_track_prefix(strip_mastering_suffix(base))
    parts = r/\s+-\s+/.split(cleaned)
    if list.length(parts) >= 2 then
      artist := clean_spaces(list.hd(default="", parts))
      title := clean_spaces(string.concat(separator=" - ", list.tl(parts)))
    else
      artist := folder_artist(filepath)
      title := cleaned
    end
  else
    artist := clean_spaces(strip_track_prefix(raw_artist))
    title := clean_spaces(strip_track_prefix(strip_mastering_suffix(raw_title)))
  end

  # Replace label-as-artist (e.g. ALCATAPES) with actual track artist
  if string.case(lower=true, artist()) == "alcatapes" then
    parts = r/\s+-\s+/.split(title())
    if list.length(parts) >= 2 then
      artist := clean_spaces(list.hd(default="", parts))
      title := clean_spaces(string.concat(separator=" - ", list.tl(parts)))
    else
      fa = folder_artist(filepath)
      if fa != "" then
        artist := fa
      end
    end
  end

  if artist() == "" then
    artist := folder_artist(filepath)
  end

  {
    artist = clean_spaces(strip_track_prefix(artist())),
    title = clean_spaces(strip_mastering_suffix(title()))
  }
end

def folder_label(filepath) =
  dir = ref(path.dirname(filepath))
  label = ref("")
  keep_going = ref(true)
  while keep_going() and dir() != "/" and dir() != "." and dir() != "" and dir() != "/music" do
    parent = path.dirname(dir())
    if parent == "/music" then
      label := clean_spaces(path.basename(dir()))
      keep_going := false
    elsif parent == dir() then
      keep_going := false
    else
      dir := parent
    end
  end
  if label() != "" then
    label()
  else
    "Alcarcia Radio"
  end
end

def build_track_meta(fname, m) =
  cleaned = clean_artist_title(fname, m["artist"], m["title"])
  raw_album = clean_spaces(m["album"])

  album =
    if raw_album != "" then
      raw_album
    else
      folder_album(fname)
    end

  label = folder_label(fname)
  dur = request.duration(fname) ?? 0.

  {
    title = cleaned.title,
    artist = cleaned.artist,
    album = album,
    label = label,
    duration = dur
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

library_files = ref([])
total_tracks = ref(0)
queue = ref([])
in_flight = ref([])
current_list = ref([])
history_list = ref([])

def refresh_library() =
  files = scan_music()
  library_files := files
  total_tracks := list.length(files)
  log("Loaded #{total_tracks()} audio tracks from /music")
end

def ensure_queue() =
  if list.length(queue()) < upcoming_limit + 4 then
    if list.length(library_files()) == 0 then
      refresh_library()
    end
    if list.length(library_files()) > 0 then
      queue := list.append(queue(), list.shuffle(library_files()))
    end
  end
end

def write_state_async() =
  cur_snap = current_list()
  upcoming_files = list.prefix(upcoming_limit, list.append(in_flight(), queue()))
  hist_snap = history_list()
  total_snap = total_tracks()

  thread.run(fun() -> begin
    upcoming_entries = list.map(fun(fname) -> begin
      m = file.metadata(fname)
      build_track_meta(fname, m)
    end, upcoming_files)

    j = json()
    if list.length(cur_snap) > 0 then
      j.add("now_playing", list.hd(cur_snap))
    end
    j.add("upcoming", upcoming_entries)
    j.add("history", hist_snap)
    j.add("total_tracks", total_snap)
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
  end)
end

def next_track() =
  ensure_queue()
  if list.length(queue()) == 0 then
    null()
  else
    fname = list.hd(default="", queue())
    queue := list.tl(queue())
    if fname == "" then
      null()
    else
      in_flight := list.append(in_flight(), [fname])
      ensure_queue()
      write_state_async()
      request.create(fname)
    end
  end
end

# Initial library scan & hourly lightweight refresh (no inotify watches on ZimaBlade)
refresh_library()
ensure_queue()
write_state_async()
thread.run(every=3600., refresh_library)

# Dynamic shuffled queue with 1-track prefetch
music = request.dynamic(id="alcarcia_dj", prefetch=1, retry_delay=2., next_track)

# Update live tracklist JSON (now playing + upcoming + server history) on every track start
music.on_track(fun(m) -> begin
  fname = m["filename"]
  if fname != "" then
    if list.length(current_list()) > 0 then
      prev = list.hd(current_list())
      history_list := list.prefix(history_limit, [prev, ...history_list()])
    end

    in_flight := drop_through(fname, in_flight())
    meta = build_track_meta(fname, m)
    current_list := [{
      title = meta.title,
      artist = meta.artist,
      album = meta.album,
      label = meta.label,
      duration = meta.duration,
      started_at = time()
    }]
    write_state_async()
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
