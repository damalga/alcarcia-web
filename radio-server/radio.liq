# Alcarcia Radio — Liquidsoap 2.2+ nonstop autodj (ZimaBlade / Intel Celeron)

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
upcoming_limit = 8
history_limit = 15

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

def build_track_meta(fname, m) =
  raw_title = m["title"]
  raw_artist = m["artist"]
  raw_album = m["album"]

  title =
    if raw_title != "" then
      raw_title
    else
      path.remove_extension(path.basename(fname))
    end

  parent_dir = path.basename(path.dirname(fname))
  album =
    if raw_album != "" then
      raw_album
    elsif parent_dir != "" and parent_dir != "music" and parent_dir != "/" then
      parent_dir
    else
      "Alcarcia Radio"
    end

  dur = request.duration(fname) ?? 0.

  {
    title = title,
    artist = raw_artist,
    album = album,
    duration = dur
  }
end

def drop_through(target, items) =
  found = ref(false)
  rest = ref([])
  list.iter(fun(x) -> begin
    if !found then
      rest := list.append(!rest, [x])
    elsif x == target then
      found := true
    end
  end, items)
  if !found then !rest else items end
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
  log("Loaded #{!total_tracks} audio tracks from /music")
end

def ensure_queue() =
  if list.length(!queue) < upcoming_limit + 4 then
    if list.length(!library_files) == 0 then
      refresh_library()
    end
    if list.length(!library_files) > 0 then
      queue := list.append(!queue, list.shuffle(!library_files))
    end
  end
end

def write_state_async() =
  cur_snap = !current_list
  upcoming_files = list.prefix(upcoming_limit, list.append(!in_flight, !queue))
  hist_snap = !history_list
  total_snap = !total_tracks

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
      file.write(
        data=json.stringify(j),
        perms=0o644,
        atomic=true,
        temp_dir=path.dirname(state_file),
        state_file
      )
    catch err do
      log("Could not write live tracklist state: #{err}")
    end
  end)
end

def next_track() =
  ensure_queue()
  if list.length(!queue) == 0 then
    null
  else
    fname = list.hd(default="", !queue)
    queue := list.tl(!queue)
    if fname == "" then
      null
    else
      in_flight := list.append(!in_flight, [fname])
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
    if list.length(!current_list) > 0 then
      prev = list.hd(!current_list)
      history_list := list.prefix(history_limit, [prev, ...!history_list])
    end

    in_flight := drop_through(fname, !in_flight)
    meta = build_track_meta(fname, m)
    current_list := [{
      title = meta.title,
      artist = meta.artist,
      album = meta.album,
      duration = meta.duration,
      started_at = time()
    }]
    write_state_async()
  end
end)

# Normalize Icecast stream metadata: keep Artist/Title tags or fall back cleanly to filename
def normalize_metadata(m) =
  artist = m["artist"]
  title = m["title"]
  if title == "" then
    filename = path.basename(m["filename"])
    clean_name = path.remove_extension(filename)
    [("title", clean_name)]
  elsif artist != "" then
    [("artist", artist), ("title", title)]
  else
    [("title", title)]
  end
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
  description="Alcarcia Radio — 24/7 Nonstop",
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
#   description="Alcarcia Radio — 24/7 Nonstop",
#   genre="Electronic",
#   url="https://www.alcarcia.com",
#   encoding="UTF-8",
#   public=false,
#   radio
# )
