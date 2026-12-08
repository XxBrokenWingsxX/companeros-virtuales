#!/bin/sh
# Una versión completa desde Windows, hasta el PR (sin merge):
#   sh herramientas/windows/version.sh 4.3.0 "Título" notas.txt
# notas.txt = solo las viñetas. Corre subir, armar y preparar en Docker, y el PR con gh en Windows.
set -e
V=$1 TITULO=$2 NOTAS=$3
[ -n "$V" ] && [ -n "$TITULO" ] && [ -f "$NOTAS" ] || { echo 'uso: version.sh X.Y.Z "Título" notas.txt'; exit 1; }
cd "$(dirname "$0")/../.."
CVD=herramientas/windows/cv-docker.sh
grep -q "\"version\": \"$V\"" app/package.json || sh $CVD subir "$V" --titulo "$TITULO"
node herramientas/cv.js novedades "$V" --titulo "$TITULO" --notas-archivo "$NOTAS"   # también valida $V antes del rm de abajo
# Rehacer una versión aún no publicada: si publicar/$V no está en origin/main, se borra y se vuelve a armar.
git fetch -q origin main
if [ -d "publicar/$V" ] && ! git cat-file -e "origin/main:publicar/$V" 2>/dev/null; then
  git rm -rq --ignore-unmatch "publicar/$V"
  git diff --cached --quiet -- "publicar/$V" || git commit -qm "Rehacer $V" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" -- "publicar/$V"
  rm -rf "publicar/$V"
fi
{ printf 'Versión %s: %s\n\n' "$V" "$TITULO"; cat "$NOTAS"; } | MSYS_NO_PATHCONV=1 docker run --rm -i -v cv-trabajo:/t cv-linux sh -c "cat > /t/notas-$V.md"
git add app/package.json app/package-lock.json app/novedades.json
git diff --cached --quiet || git commit -qm "$V: $TITULO" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
# La suite completa la corre Actions sobre el PR (8 máquinas) y cv merge exige verde; aquí solo con CV_PRUEBAS=1.
[ -z "$CV_PRUEBAS" ] || sh $CVD pruebas --jobs 2   # con más a la vez las pruebas de tiempos fallan en falso
t=$(date +%s); sh $CVD armar; echo "armar: $(($(date +%s) - t)) s"
sh $CVD preparar --version "$V"
CV_HILO=cmsg_01MojQWPBTJgBqaa32Xt8yx82ffoVLRZH41iu4Vbj6EBA9 CV_COMMIT_TRAILER="Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" \
CV_PR_PIE="🤖 Generated with [Claude Code](https://claude.com/claude-code)" \
node herramientas/cv.js pr --version "$V"
