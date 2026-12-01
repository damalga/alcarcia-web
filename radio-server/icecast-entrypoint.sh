#!/bin/sh
# Render /etc/icecast.xml.tpl with passwords from the environment and start Icecast.
# Passwords are XML-escaped and then escaped for sed, so characters like & | \ < >
# end up verbatim in the config instead of silently producing a different password.
set -eu

xml_escape() {
  printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/"/\&quot;/g' -e "s/'/\&apos;/g"
}

sed_escape() {
  printf '%s' "$1" | sed -e 's/[\\&|]/\\&/g'
}

render_value() {
  sed_escape "$(xml_escape "$1")"
}

for var in ICECAST_SOURCE_PASSWORD ICECAST_RELAY_PASSWORD ICECAST_ADMIN_PASSWORD; do
  eval "value=\${$var:-}"
  case "$value" in
    ""|CHANGE_ME_*)
      echo "WARNING: $var is empty or still the CHANGE_ME default; set it in radio-server/.env" >&2
      ;;
  esac
done

src=$(render_value "${ICECAST_SOURCE_PASSWORD:-}")
relay=$(render_value "${ICECAST_RELAY_PASSWORD:-}")
admin=$(render_value "${ICECAST_ADMIN_PASSWORD:-}")

sed \
  -e "s|CHANGE_ME_SOURCE_PASSWORD|${src}|g" \
  -e "s|CHANGE_ME_RELAY_PASSWORD|${relay}|g" \
  -e "s|CHANGE_ME_ADMIN_PASSWORD|${admin}|g" \
  /etc/icecast.xml.tpl > /tmp/icecast.xml

exec icecast -c /tmp/icecast.xml
