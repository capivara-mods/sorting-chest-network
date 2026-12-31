// Executa a tela do RP sem o jogo: monta os controles, liga os dados do formulário e faz as contas dos bindings com as
// regras medidas no 1.26.70.3 (wiki mcbe-dev, "expressions"). Só o que as nossas telas usam; o que é do vanilla fica de fora.
import { readFileSync } from "node:fs";

const ui = JSON.parse(readFileSync(new URL("../packs/organizador_rp/ui/server_form.json", import.meta.url), "utf8"));

/** O resultado de uma conta é lido de novo pela aparência: "12;;" vira 12, "true" vira booleano. */
function rele(s) {
  if (typeof s !== "string") return s;
  const n = /^-?\d+/.exec(s);
  if (n) return Number(n[0]);
  if (/^(yes|true)$/i.test(s)) return true;
  if (/^(no|false)$/i.test(s)) return false;
  if (/^([*+\-/<=>.]|inf|nan)/i.test(s) || /^(and|or|not)$/.test(s)) throw new Error(`texto que o jogo leria como outra coisa: ${s}`);
  return s;
}
const num = (v) => (typeof v === "string" ? (/^-?\d+$/.test(v.trim()) ? Number(v) : undefined) : Number(v));
const corta = (s, n) => { const b = Buffer.from(s).subarray(0, n); return new TextDecoder("utf-8").decode(b).replace(/\uFFFD+$/, ""); };
const OPS = {
  "*"(a, b) {
    if (typeof a === "string") { const f = /^%\.(\d+)s$/.exec(a); if (typeof b !== "string") return f && typeof b === "number" ? b : ""; if (!f) throw new Error("formato " + a); return rele(corta(b, Number(f[1]))); }
    return Number(a) * Number(b);
  },
  "+"(a, b) { return typeof a === "string" || typeof b === "string" ? rele(String(a) + String(b)) : Number(a) + Number(b); },
  "-"(a, b) {
    if (typeof a === "string" && typeof b === "string") return b === "" ? rele(a) : rele(a.split(b).join(""));
    if (typeof a === "string") return num(a) === undefined ? a : num(a) - b;
    if (typeof b === "string") return a;
    return Number(a) - Number(b);
  },
  "="(a, b) { if (typeof a === "boolean" || typeof b === "boolean") return !!a === !!b; return typeof a === typeof b ? a === b : !a && !b; },
  ">"(a, b) { return typeof a === typeof b && typeof a !== "string" ? a > b : !!a && !b; },
  "<"(a, b) { return typeof a === typeof b && typeof a !== "string" ? a < b : !a && !!b; },
  and: (a, b) => !!a && !!b, or: (a, b) => !!a || !!b,
};
const NIVEIS = [["or"], ["and"], ["=", "<", ">"], ["+", "-"], ["*"]];
const cache = new Map();
export function conta(expr, props) {
  if (expr.includes("% 65536")) return num(props["#form_button_texture"] ?? "") ?? ""; // a do Chest-UI: no jogo dá o próprio número
  // "))" e depois and/or com uma conta na frente ("(1 * ((...)) and ..."): o jogo larga o "1 *" e sobra sim/não (EXP-29 e EXP-41)
  if (/^\((\d+|'[^']*') [*+\-/] .*\)\) (and|or) /.test(expr)) expr = expr.replace(/^\((\d+|'[^']*') [*+\-/] /, "(");
  if (!cache.has(expr)) {
    // "))" seguido de sinal: o jogo não fecha o parêntese de fora
    if (/\)\) [*+\-/=<>]/.test(expr)) throw new Error("conta que o jogo lê errado: " + expr);
    const t = expr.match(/'[^']*'|#[\w]+|\d+|and\b|or\b|not\b|[()*+\-=<>]/g);
    let i = 0;
    const nivel = (n) => {
      if (n === NIVEIS.length) return fator();
      let a = nivel(n + 1);
      while (NIVEIS[n].includes(t[i])) { const op = OPS[t[i++]], e = a, d = nivel(n + 1); a = (p) => op(e(p), d(p)); }
      return a;
    };
    const fator = () => {
      const x = t[i++];
      if (x === "(") { const r = nivel(0); if (t[i++] !== ")") throw new Error("parêntese em " + expr); return r; }
      if (x === "not") { const r = fator(); return (p) => !r(p); }
      if (x[0] === "'") return () => x.slice(1, -1);
      if (x[0] === "#") return (p) => p[x] ?? "";
      return () => Number(x);
    };
    const f = nivel(0);
    if (i !== t.length) throw new Error("sobrou conta em " + expr);
    cache.set(expr, f);
  }
  return cache.get(expr)(props);
}

/** Uma tela aberta. dados(colecao, binding, indices) dá o valor de cada campo do formulário; `globais`, os sem coleção. */
export class Tela {
  constructor(raiz, { dados, globais, controles = {}, telas = ui }) {
    this.telas = telas;
    Object.assign(this, { dados, globais, ligadas: {}, nos: [], porNome: new Map(Object.entries(controles).map(([n, p]) => [n, { p }])) });
    this.raiz = this.monta(raiz, `raiz@server_form.${raiz}`, {}, undefined, {});
    this.passa();
  }

  monta(nome, chave, def, pai, idx) {
    const [curto, base] = chave.split("@");
    const nossa = base?.startsWith("server_form.") ? this.molde(base.slice(12)) : { base, def: {} };
    const d = { ...nossa.def, ...def };
    const no = { nome: curto, tipo: d.type ?? nossa.base, d, pai, idx, p: { "#visible": true, ...d.property_bag }, filhos: [] };
    if (no.tipo === "common.toggle") no.chave = { grupo: d.$toggle_name, i: d.$toggle_group_forced_index, radio: d.$radio_toggle_group }, no.p["#toggle_state"] = this.ligada(no);
    this.nos.push(no);
    if (this.porNome.has(curto) && (no.chave || curto.startsWith("org_"))) no.repetido = true;
    this.porNome.set(curto, no);
    for (const c of d.controls ?? []) {
      const [k, v] = Object.entries(c)[0];
      no.filhos.push(this.monta(k, k, v, no, v.collection_index === undefined ? idx : { ...idx, [d.collection_name]: v.collection_index }));
    }
    if (d.$scrolling_content) no.filhos.push(this.monta("rolagem", "rolagem@" + d.$scrolling_content, {}, no, idx));
    return no;
  }

  molde(nome) {
    const k = Object.keys(this.telas).find((x) => x.split("@")[0] === nome);
    if (!k) throw new Error("modelo que não existe: " + nome);
    return { def: this.telas[k], base: k.split("@")[1] };
  }

  visivel(no) { for (let n = no; n; n = n.pai) if (n.p["#visible"] === false) return false; return true; }

  /** Refaz as contas até nada mudar, como o jogo. */
  passa() {
    for (let volta = 0; volta < 40; volta++) {
      let mudou = false;
      const poe = (no, k, v) => { no.p[k] = v; };
      for (const no of [...this.nos]) {
        const antes = { ...no.p }; // dois bindings no mesmo alvo: vale o último, sem contar como mudança
        if (no.chave) poe(no, "#toggle_state", this.ligada(no));
        for (const b of no.d.bindings ?? []) {
          if (b.binding_type === "collection_details" || b.binding_name === "#null" && b.binding_type === "collection") continue;
          if (b.binding_condition === "always_when_visible" && !this.visivel(no)) continue;
          if (b.binding_type === "view") {
            const fonte = b.source_control_name ? this.porNome.get(b.source_control_name)?.p : no.p;
            if (!fonte) throw new Error("não achei o controle " + b.source_control_name);
            poe(no, b.target_property_name, conta(b.source_property_name, fonte));
          } else if (b.binding_type === "collection") {
            const i = no.idx[b.binding_collection_name];
            if (i === undefined) throw new Error(`${no.nome}: sem índice em ${b.binding_collection_name}`);
            poe(no, b.binding_name_override ?? b.binding_name, this.dados(b.binding_name, no.idx) ?? "");
          } else poe(no, b.binding_name_override ?? b.binding_name, this.globais[b.binding_name] ?? "");
        }
        if (Object.keys(no.p).some((k) => no.p[k] !== antes[k])) mudou = true;
        if (no.chave) for (const x of no.filhos) poe(x, "#visible", x.nome === (no.p["#toggle_state"] ? "checked" : "unchecked"));
        const n = no.p["#collection_length"];
        const quantas = Array.isArray(n) ? n.length : Number.isInteger(n) && n >= 0 ? n : 1; // sim/não ou texto: o jogo monta 1 (COL-27)
        if (no.d.factory && n !== undefined && quantas !== no.filhos.length) {
          for (let i = no.filhos.length; i < quantas; i++) {
            const modelo = Array.isArray(n) ? no.d.factory.control_ids[n[i]]?.slice(1) : no.d.factory.control_name;
            if (!modelo) throw new Error("a fábrica não tem modelo para " + n[i]);
            no.filhos.push(this.monta("op" + i, `op${i}@${modelo}`, {}, no, { ...no.idx, [no.d.collection_name]: i }));
          }
          mudou = true;
        }
      }
      if (!mudou) return this.confereGrupos();
    }
    throw new Error("as contas não param de mudar");
  }

  /** O jogo desliga todo rádio do mesmo nome e outro índice, sem olhar o pai: dois ligados brigam sem fim (o jogo fechou na 1.2.4). */
  confereGrupos() {
    const ligado = new Map();
    for (const { chave, p } of this.nos) {
      if (!chave?.radio || !p["#toggle_state"]) continue;
      if (ligado.has(chave.grupo) && ligado.get(chave.grupo) !== chave.i) throw new Error("dois rádios ligados no grupo " + chave.grupo);
      ligado.set(chave.grupo, chave.i);
    }
  }

  ligada(no) {
    return no.chave.radio ? (this.ligadas[no.chave.grupo] ?? 0) === no.chave.i : !!this.ligadas[no.chave.grupo];
  }

  clica(no) {
    if (!no || !this.visivel(no)) throw new Error("clique em algo que não está na tela");
    this.ligadas[no.chave.grupo] = no.chave.radio ? no.chave.i : !this.ligadas[no.chave.grupo];
    this.passa();
  }

  dentro(no, f) { return no.filhos.flatMap((x) => [...(f(x) ? [x] : []), ...this.dentro(x, f)]); }
  acha(nome, no = this.raiz) { return this.dentro(no, (x) => x.nome === nome)[0]; }
  texto(nome, no) { const x = this.acha(nome, no); return x && this.visivel(x) ? x.p[x.d.text] : undefined; }
}

/** A tela de um ModalForm falso (mundo_falso.js). Arrastar uma barra é mudar `form.linhas[i].valor` e chamar `passa()`. */
export function abreModal(raiz, form) {
  const l = (idx) => form.linhas[idx.custom_form];
  return new Tela(raiz, {
    globais: { "#title_text": form.titulo, "#submit_text": form.enviar, "#custom_form_length": form.linhas.map((x) => x.tipo) },
    dados: (nome, idx) => ({ "#custom_text": () => l(idx).texto, "#custom_slider_text": () => `${l(idx).texto}: ${l(idx).valor}`, "#custom_tooltip_text": () => l(idx).dica })[nome](),
  });
}

/** A tela de um ActionForm falso. `digitado` é o texto do campo de busca. */
export function abreBotoes(raiz, form, digitado = { "#item_name": "" }) {
  return new Tela(raiz, {
    globais: { "#title_text": form.titulo }, controles: { org_digitado: digitado },
    dados: (nome, idx) => ({ "#form_button_text": form.botoes[idx.form_buttons], "#form_button_texture": form.icones[idx.form_buttons], "#form_button_texture_file_system": "InUserPackage" })[nome],
  });
}
