# Alcarcia Radio — ZimaBlade Server (`Icecast2` + `Liquidsoap`)

Stack ligero 24/7 pensado para **ZimaBlade (Intel Celeron + Rocky Linux 9 con SELinux activo)** compartiendo `/mnt/Music` con Navidrome en modo solo lectura (`:ro,z`).

## Archivos
- `docker-compose.yml` — Levanta `icecast` (solo en `127.0.0.1:8000`) y `liquidsoap` montando `/mnt/Music/Polymorphism`, `/mnt/Music/Alcatapes` y `/mnt/Music/Otros` en `:ro,z`, más un volumen compartido `radio_state` para servir `/live/tracklist.json`.
- `Dockerfile.icecast` — Imagen mínima Alpine (~15 MB) con Icecast2 oficial + `mailcap` (MIME JSON) sin root y logs a stdout/stderr.
- `icecast.xml` — Configuración de Icecast2 con CORS habilitado (`Access-Control-Allow-Origin: *`) para `/stream`, `/status-json.xsl` y `/live/tracklist.json`.
- `radio.liq` — Cola aleatoria dinámica (`request.dynamic`) sobre `/music`, crossfade de 3s, metadatos artista/título, MP3 192kbps, recarga horaria ligera sin `inotify` y escritura atómica de `/state/tracklist.json` (`now_playing`, `upcoming`, `history`, `total_tracks`).

---

## 1. Copiar y configurar en la ZimaBlade

```bash
scp -r radio-server/ usuario@zimablade:~/alcarcia-radio
ssh usuario@zimablade
cd ~/alcarcia-radio
cp .env.example .env
```

1. Edita `.env` y define una contraseña segura en `ICECAST_SOURCE_PASSWORD` (y ajusta `MUSIC_DIR` si tu biblioteca no está en `/mnt/Music`).
2. Edita `icecast.xml` y reemplaza:
   - `<source-password>` con la **misma** contraseña de `ICECAST_SOURCE_PASSWORD`.
   - `<relay-password>` y `<admin-password>` con contraseñas seguras distintas.

> **Nota sobre SELinux en Rocky Linux 9:** el volumen usa `:ro,z` (con `z` minúscula) para que la etiqueta `container_file_t` sea compartida entre contenedores y **no rompa el acceso de Navidrome** a `/mnt/Music`. Si Navidrome corre como servicio nativo del host (systemd) en lugar de contenedor, confirma los contextos antes con `ls -Zd /mnt/Music`.

## 2. Arrancar y verificar en local

```bash
docker compose up -d --build
docker compose logs -f
```

Comprueba Icecast y las cabeceras CORS en la propia ZimaBlade:

```bash
curl -I http://127.0.0.1:8000/status-json.xsl
curl -s http://127.0.0.1:8000/status-json.xsl | head -c 500
curl -s http://127.0.0.1:8000/live/tracklist.json | head -c 500
```

Deberías ver `Access-Control-Allow-Origin: *`, el mount `/stream` con el título en emisión y `/live/tracklist.json` con `now_playing`, `upcoming` y `history`.

## 3. Exponer en `https://radio.alcarcia.com` con `cloudflared`

### Opción A — Túnel gestionado desde Cloudflare Zero Trust Dashboard (recomendada)
1. En **Zero Trust → Networks → Tunnels**, abre tu túnel existente en la ZimaBlade (o crea uno nuevo e instala el conector en Rocky Linux 9).
2. En **Public Hostname**, añade una ruta:
   - **Subdomain:** `radio`
   - **Domain:** `alcarcia.com`
   - **Type:** `HTTP`
   - **URL:** `localhost:8000`
3. Guarda. Cloudflare creará el registro DNS automáticamente.

### Opción B — Túnel gestionado por fichero local (`~/.cloudflared/config.yml`)
Añade la regla `ingress` antes del fallback `http_status:404`:

```yaml
ingress:
  - hostname: radio.alcarcia.com
    service: http://127.0.0.1:8000
  - service: http_status:404
```

Crea el registro DNS y reinicia el servicio:

```bash
cloudflared tunnel route dns <NOMBRE_DEL_TUNEL> radio.alcarcia.com
sudo systemctl restart cloudflared
```

> **Consejo para streaming en Cloudflare:** asegúrate de desactivar cualquier regla de caché agresiva para `radio.alcarcia.com/stream` y `radio.alcarcia.com/status-json.xsl` (Icecast ya envía `Cache-Control: no-cache, no-store`).

## 4. Conectar con la web (`alcarcia.com`)

1. En el frontend, `VITE_RADIO_STREAM_URL` apunta por defecto a `https://radio.alcarcia.com/stream` (puedes sobrescribirlo en `.env` o en las variables de entorno de Cloudflare Pages / Netlify).
2. `public/_headers` ya incluye `https://radio.alcarcia.com` en `media-src` y `connect-src`.
3. Para el modo **Tape Fallback**, coloca uno o varios `.mp3` ligeros en `public/radio-fallback/` y actualiza los títulos y duraciones reales (en segundos) en `public/radio-fallback/playlist.json`.
