# Alcarcia Radio — Liquidsoap 2.2+ nonstop autodj (ZimaBlade / Intel Celeron)

settings.log.stdout.set(true)
settings.log.level.set(3)

source_password = environment.get(
  default="CHANGE_ME_SOURCE_PASSWORD",
  "ICECAST_SOURCE_PASSWORD"
)

# Recursive shuffle over /music.
# Avoid reload_mode="watch" on large libraries (~371 GB) so we do not exhaust
# Linux inotify watches or spike Celeron CPU.
# Periodic lightweight reload every hour (adjust to 21600 for 6h, or use reload_mode="rounds").
music = playlist(
  mode="randomize",
  reload_mode="seconds",
  reload=3600,
  prefetch=1,
  "/music"
)

# Normalize metadata: keep Artist/Title tags or fall back cleanly to filename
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
