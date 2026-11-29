# radio-server

Base ligera con **Icecast2 + Liquidsoap** en Docker para montar una radio web autohosteada 24/7 en loop aleatorio a partir de carpetas locales de audio.

## Qué incluye

- `docker-compose.yml` — Levanta `icecast` (en `127.0.0.1:8000`) y `liquidsoap` montando tus carpetas de música en solo lectura.
- `Dockerfile.icecast` / `icecast.xml` — Icecast2 mínimo sobre Alpine con CORS habilitado (`*`).
- `radio.liq` — AutoDJ en MP3 192 kbps con crossfade de 3s, limpieza automática de metadatos (`title` / `artist`), recarga horaria de biblioteca y estado en JSON.
- `.env.example` — Plantilla para rutas de música y contraseñas de Icecast.

## Uso rápido

1. Crea tu `.env` a partir de la plantilla y define contraseñas y rutas a tus carpetas de audio:

   ```bash
   cp .env.example .env
   ```

2. Ajusta los volúmenes de música en `docker-compose.yml` (todo lo montado bajo `/music` entra en rotación) y personaliza el nombre/URL de tu emisora en `icecast.xml` y `radio.liq`.

3. Arranca el stack:

   ```bash
   docker compose up -d --build
   ```

   Si más adelante modificas solo `radio.liq`, aplica los cambios con `docker compose restart liquidsoap`.

## Endpoints para tu web

Con el contenedor corriendo en `http://127.0.0.1:8000`:

- `/stream` — Emisión MP3 192 kbps lista para cualquier etiqueta `<audio>`.
- `/status-json.xsl` — Estado de Icecast (oyentes y título actual).
- `/live/tracklist.json` — Cola en directo generada por Liquidsoap (`now_playing`, `upcoming`, `history`, `total_tracks`).

## Publicar en producción

Publica `http://127.0.0.1:8000` detrás de HTTPS con tu proxy inverso habitual (Caddy, Nginx, Traefik o Cloudflare Tunnel) y asegúrate de **no cachear** `/stream`, `/status-json.xsl` ni `/live/tracklist.json`.
