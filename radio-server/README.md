# radio-server

Base ligera con **Icecast2 + Liquidsoap** en Docker para montar una radio web autohosteada 24/7 en loop aleatorio a partir de carpetas locales de audio.

## Qué incluye

- `docker-compose.yml` — Levanta `icecast` (en `127.0.0.1:8000`) y `liquidsoap` montando tus carpetas de música en solo lectura.
- `Dockerfile.icecast` / `icecast.xml` / `icecast-entrypoint.sh` — Icecast2 mínimo sobre Alpine con CORS habilitado (`*`). Las contraseñas se escapan al generar la config, así que admiten `&`, `|`, `<`, etc.
- `radio.liq` — AutoDJ en MP3 192 kbps con crossfade de 3s, limpieza automática de metadatos (`title` / `artist`), recarga horaria de biblioteca (los temas nuevos entran en el ciclo actual sin reiniciar) y estado en JSON.
- `.env.example` — Plantilla para rutas de música, contraseñas de Icecast y `RADIO_STREAM_DELAY` (segundos de búfer del oyente que se compensan en la barra de progreso; súbelo si la web cambia de tema antes de oírse).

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

**Expón solo esas tres rutas.** Si el proxy o túnel publica el puerto entero, `/admin/` queda accesible desde Internet y cualquiera con la contraseña de source podría emitir en `/stream` con un `PUT`. Ejemplo de ingress para `cloudflared`:

```yaml
ingress:
  - hostname: radio-stream.example.com
    path: ^/(stream|status-json\.xsl|live/tracklist\.json)$
    service: http://127.0.0.1:8000
  - hostname: radio-stream.example.com
    service: http_status:404
  - service: http_status:404
```
