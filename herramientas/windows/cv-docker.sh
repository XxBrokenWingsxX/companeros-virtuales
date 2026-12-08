#!/bin/sh
# cv en Windows: corre `cv <comando>` dentro de un contenedor Linux (sin ventanas en la pantalla de David).
#   sh herramientas/windows/cv-docker.sh pruebas --solo casa
# La llave de firma se monta de solo lectura (CV_FIRMA_WIN); lo armado queda en el volumen cv-trabajo.
set -e
REPO=$(cd "$(dirname "$0")/../.." && pwd -W 2>/dev/null || pwd)
FIRMA=${CV_FIRMA_WIN:-C:/Users/david/Projects/companeros-virtuales/firma}
docker build -q -t cv-linux "$REPO/herramientas/windows" >/dev/null
MSYS_NO_PATHCONV=1 exec docker run --rm --shm-size=1g \
  -v "$REPO:/repo" -v "$FIRMA:/firma:ro" -v cv-trabajo:/tmp/cv-trabajo -v cv-cache:/root/.cache -v cv-npm:/root/.npm \
  -e CV_FIRMA=/firma -w /repo cv-linux node herramientas/cv.js "$@"
