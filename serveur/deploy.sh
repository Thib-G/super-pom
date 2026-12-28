#!/bin/bash
# Met le site à jour depuis GitHub : récupère le code, compile, copie. Lancé par .github/workflows/vps.yml.
# Il se met à jour avec le reste du dépôt : une modification ne compte qu'au déploiement suivant.
# Si une étape échoue avant la copie, le site en ligne ne change pas.
set -euo pipefail

REPO=${SUPERPOM_REPO:-$HOME/dev/super-pom}
SITE=${SUPERPOM_SITE:-/var/www/super-pom.goelff.be/public_html}
stop() { echo "ARRÊT : $*" >&2; exit 1; }

main() {
  [ -d "$REPO/.git" ] || stop "dépôt absent : $REPO"
  [ -d "$SITE" ] || stop "dossier du site absent : $SITE"
  cd "$REPO"

  # Un seul déploiement à la fois
  exec 9> .git/deploy.lock
  flock -w 300 9 || stop "un autre déploiement est en cours"

  # Le Node 24 le plus récent installé par nvm
  local node
  node=$(ls -d "$HOME"/.nvm/versions/node/v24.*/bin 2> /dev/null | sort -V | tail -1 || true)
  [ -n "$node" ] && export PATH="$node:$PATH"
  command -v npm > /dev/null || stop "Node est introuvable"

  [ "$(git branch --show-current)" = main ] || stop "le dépôt n'est pas sur la branche main"
  [ -z "$(git status --porcelain)" ] || stop "le dépôt contient des modifications"
  git fetch --quiet origin main
  git merge --quiet --ff-only origin/main || stop "l'historique de GitHub a divergé"
  echo "Version : $(git log -1 --format='%h %s')"

  # Les fichiers de la version en place restent encore 7 jours, pour les pages déjà ouvertes
  local f
  for f in dist/assets/*; do
    if [ -f "$SITE/assets/${f##*/}" ]; then touch "$SITE/assets/${f##*/}"; fi
  done

  nice -n 19 npm ci --ignore-scripts --no-fund --no-audit
  GITHUB_SHA=$(git rev-parse HEAD) nice -n 19 npm run build
  [ -s dist/index.html ] && [ -d dist/assets ] || stop "compilation incomplète"

  # Les pages en dernier : elles ne citent jamais un fichier qui n'est pas encore copié
  (cd dist && find . -type f ! -name '*.html'; cd "$REPO/dist" && find . -type f -name '*.html') | while read -r f; do
    mkdir -p "$SITE/$(dirname "$f")"
    install -m 644 "dist/$f" "$SITE/$f.nouveau"
    mv -f "$SITE/$f.nouveau" "$SITE/$f"
    cmp -s "dist/$f" "$SITE/$f" || stop "copie ratée : $f"
  done

  find "$SITE/assets" -maxdepth 1 -type f -mtime +7 | while read -r f; do
    if [ ! -e "dist/assets/${f##*/}" ]; then rm -- "$f"; echo "Ancien fichier retiré : ${f##*/}"; fi
  done

  echo "Site à jour."
}

# Tout est lu avant d'être lancé (git peut remplacer ce fichier en route), et rien ne vient de l'appelant
main < /dev/null
