// Diagnóstico no console do servidor (não é texto para o jogador).
export function warn(tag, e) {
  try {
    console.warn("[org] " + tag + ": " + (e?.message ?? e));
  } catch { /* console indisponível */ }
}
