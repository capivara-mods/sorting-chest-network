// O formulário novo do jogo (CustomForm), que muda com a tela aberta: usado na busca digitada e em "dividir a rede".
import { system } from "@minecraft/server";
import { CustomForm, ObservableBoolean, ObservableString, ObservableUIRawMessage } from "@minecraft/server-ui";
import { espera } from "./mundo.js";
import { warn } from "./log.js";

/** Valor da tela que só vai para o cliente quando muda de verdade. */
function valor(Classe, inicial) {
  const obs = new Classe(inicial);
  let atual = JSON.stringify(inicial);
  return { obs, poe(v) { const t = JSON.stringify(v); if (t !== atual) { atual = t; obs.setData(v); } } };
}
/** Texto que muda: `{ rawtext: partes }`. As partes não podem trocar de formato (translate vira text): sobra resto do texto antigo no cliente. */
export const texto = (partes = [{ text: "" }]) => { const v = valor(ObservableUIRawMessage, { rawtext: partes }); return { obs: v.obs, poe: (p) => v.poe({ rawtext: p }) }; };
export const chaveLiga = (inicial = false) => valor(ObservableBoolean, inicial);
export const imagem = (inicial) => {
  const src = valor(ObservableString, inicial.imageSrc), pack = valor(ObservableString, inicial.imagePackId);
  return { obs: { imageSrc: src.obs, imagePackId: pack.obs }, poe(i) { pack.poe(i.imagePackId); src.poe(i.imageSrc); } };
};

/**
 * Uma tela. `vai(f)` fecha e chama f só depois de ela sair da frente do jogador; `mostra()` espera fechar.
 * Um clique dado enquanto a tela fecha não conta.
 */
export function tela(player, titulo) {
  const form = new CustomForm(player, titulo);
  let proximo;
  return {
    form,
    /** Embrulha o clique de um botão: erro vira aviso no log, em vez de travar a tela. */
    ao: (f) => () => { if (proximo) return; try { f(); } catch (e) { warn("tela", e); } },
    vai(f) { proximo = f; form.close(); },
    async mostra() {
      try {
        for (let i = 0; i < 6; i++) {
          if ((await form.show()) !== "UserBusy") break; // a tela anterior ainda não saiu
          await espera(4);
        }
      } catch (e) { warn("CustomForm.show", e); }
      if (proximo) system.run(() => { if (player.isValid) proximo(); });
    },
  };
}
