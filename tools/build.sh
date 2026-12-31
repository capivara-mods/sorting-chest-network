#!/usr/bin/env bash
# Gera dist/sorting-chest-network-<versão>.mcaddon (CurseForge: sem os mods do servidor) e
# dist/sorting-chest-network-server.tgz (pastas organizador_bp/organizador_rp completas, para o servidor).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

npm test >/dev/null
BPN="Sorting Chest Network BP"
RPN="Sorting Chest Network RP"
VER=$(python3 -c "import json;print('.'.join(map(str,json.load(open('packs/organizador_bp/manifest.json'))['header']['version'])))")

rm -rf dist
mkdir -p "dist/mcaddon/$BPN" "dist/mcaddon/$RPN" dist/server
cp -R packs/organizador_bp/. "dist/mcaddon/$BPN/"
cp -R packs/organizador_rp/. "dist/mcaddon/$RPN/"
cp -R packs/organizador_bp dist/server/organizador_bp
cp -R packs/organizador_rp dist/server/organizador_rp

# Público: troca o que é só do servidor (mods instalados lá e os ícones deles) pelas versões vazias de tools/publico
# e tira os nomes desses mods dos textos.
if [ -d tools/publico ]; then
  cp tools/publico/servidor_mods.js tools/publico/servidor_icones.js "dist/mcaddon/$BPN/scripts/lib/"
  MODS=$(node -e 'import("./packs/organizador_bp/scripts/lib/servidor_mods.js").then((m) => console.log(m.MODS_SERVIDOR.map((x) => x.id).join("|")))')
  for f in "dist/mcaddon/$RPN/texts/"*.lang; do
    grep -vE "^org\.mod\.($MODS)=" "$f" > "$f.tmp" && mv "$f.tmp" "$f"
  done
fi

find dist -name '._*' -delete
find dist -name '.DS_Store' -delete

(
  cd dist/mcaddon
  COPYFILE_DISABLE=1 zip -X -r "../sorting-chest-network-$VER.mcaddon" "$BPN" "$RPN" >/dev/null
)
(
  cd dist/server
  COPYFILE_DISABLE=1 tar -czf ../sorting-chest-network-server.tgz organizador_bp organizador_rp
)
rm -rf dist/mcaddon dist/server

echo "Pacotes em dist/:"
ls -1 dist/
