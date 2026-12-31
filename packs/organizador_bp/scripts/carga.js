// Efeito visual: uma caixinha (partícula org:carga) corre pelo meio dos condutores, do Baú Organizador
// até o baú que recebeu a pilha. O item já foi para o baú; isto é só o efeito chegando em seguida.
// Cada trecho de um bloco é uma partícula lançada na direção do próximo, com a velocidade certa para emendar.
import { system, MolangVariableMap } from "@minecraft/server";
import { TICKS_POR_BLOCO } from "./lib/config.js";
import { warn } from "./log.js";

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { red: ((n >> 16) & 255) / 255, green: ((n >> 8) & 255) / 255, blue: (n & 255) / 255 };
}

let avisou = false;

export function animaCarga(dim, caminho, corHex, atraso) {
  const cor = rgb(corHex);
  const vel = 20 / TICKS_POR_BLOCO; // blocos por segundo
  const vida = TICKS_POR_BLOCO / 20 + 0.02; // um pouco mais que um trecho: emenda sem buraco
  for (let i = 0; i < caminho.length - 1; i++) {
    const a = caminho[i], b = caminho[i + 1];
    system.runTimeout(() => {
      try {
        const m = new MolangVariableMap();
        m.setColorRGB("variable.cor", cor);
        m.setVector3("variable.dir", { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
        m.setFloat("variable.speed", vel);
        m.setFloat("variable.vida", vida);
        dim.spawnParticle("org:carga", { x: a.x + 0.5, y: a.y + 0.5, z: a.z + 0.5 }, m);
      } catch (e) {
        if (!avisou) { avisou = true; warn("carga", e); } // área descarregada no meio do caminho etc.
      }
    }, atraso + i * TICKS_POR_BLOCO);
  }
}
