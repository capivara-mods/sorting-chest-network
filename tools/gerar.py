"""Gera o guia dentro do jogo (livro com abas e páginas) dos quatro mods: Elevador, Organizador, Mochilas e Wings & Wheels.

    python3 guias/gerar.py                      # telas, script, item e receita
    python3 guias/gerar.py <pasta das páginas>     # copia também as páginas, os ícones e os livros de lá (desenhados por paginas.py)

A tela é a do Guia do Pilar (1.6.164): abas = common.toggle em grupo e a página é filha da aba ligada, tudo no jogo do jogador, sem piscar.

CONVIVÊNCIA: o jogo tem um só `ui/server_form.json`, e quando dois pacotes trocam a mesma peça vale a do pacote de cima. Por isso os quatro
levam a MESMA porta de entrada, com os guias dos quatro: tanto faz qual fica em cima e quais estão instalados. Ela se chama
`elev_long_form_router` porque o Guia do Pilar chama esse nome. Mudou aqui, os quatro precisam sair com versão nova.
Cada guia fica atrás de uma fábrica de 0 ou 1 (como as telas do Organizador): só é montado quando o título pede.
Dentro da fábrica nada depende de ligação (`binding`), que lá não é lida na primeira vez: título e abas são texto fixo, um guia por idioma.
"""
import json, shutil, subprocess, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
MARCA = "§1§g§u"          # começo invisível do título de todo guia
# O título no .lang começa com uma destas; idioma sem .lang nosso usa o en_US. Uma marca por língua, e não "tem o guia and não tem PT":
# com "and" dentro de "(1 * ...)" o jogo larga o "1 *", a fábrica recebe sim/não e monta a tela sempre (os 4 guias em inglês de uma vez, visto no jogo).
LINGUA = {"pt": "§p§r", "en": "§q§r"}

# pasta das texturas, código do mod no título, packs, item, receita da cópia, nome (pt, en) e abas (página, pt, en)
MODS = {
    "elevador": dict(letra="§a§e", bp="elevador/packs/elevador_bp", rp="elevador/packs/elevador_rp", item="elev:manual", chave="elev.guia",
        copia=["elev:piso"], nome=("Guia do Elevador", "Elevator Guide"),
        abas=[("montar", "Montar", "Build"), ("painel", "Usar", "Use"), ("andares", "Andares", "Floors"), ("junto", "Quem vai", "Who rides"),
              ("receitas", "Receitas", "Recipes"), ("avisos", "Mensagens", "Messages")]),
    "organizador": dict(letra="§a§c", bp="organizador/packs/organizador_bp", rp="organizador/packs/organizador_rp", item="org:guia", chave="org.guia",
        copia=["org:condutor"], nome=("Guia do Baú Organizador", "Sorting Chest Guide"),
        abas=[("rede", "Montar", "Build"), ("mapa", "Mapeador", "Mapper"), ("buscar", "Buscar item", "Find item"), ("dividir", "Dividir", "Split"),
              ("receitas", "Receitas", "Recipes"), ("saber", "Bom saber", "Good to know")]),
    "mochila": dict(letra="§a§m", bp="mochila/packs/mochila_bp", rp="mochila/packs/mochila_rp", item="moch:guia", chave="moch.guia",
        copia=["minecraft:leather", "minecraft:string"], nome=("Guia das Mochilas", "Backpack Guide"),
        abas=[("tres", "As três", "The three"), ("abrir", "Abrir", "Open"), ("botoes", "Botões", "Buttons"), ("melhorar", "Melhorar", "Upgrade"),
              ("bau", "Menu do baú", "Chest menu"), ("receitas", "Receitas", "Recipes")]),
    "aviao": dict(letra="§a§a", bp="aviao/Aviaobe", rp="aviao/Aviaore", item="aviao:guia", chave="aviao.guia",
        copia=["aviao:chapa"], nome=("Guia dos Veículos", "Vehicle Guide"),
        abas=[("comecar", "Começar", "Start"), ("pecas", "Peças 1", "Parts 1"), ("pecas2", "Peças 2", "Parts 2"), ("veiculos", "Veículos", "Vehicles"),
              ("pilotar", "Pilotar", "Driving"), ("tela", "Melhorias", "Upgrades"), ("combustivel", "Combustível", "Fuel"), ("cores", "Cores", "Colors")]),
}

CANTO = {"anchor_from": "top_left", "anchor_to": "top_left"}
MEIO = {"anchor_from": "left_middle", "anchor_to": "left_middle"}
CHEIO = ["100%", "100%"]
ESCURO = [0.17, 0.17, 0.17]
TITULO = {"binding_name": "#title_text", "binding_condition": "always"}


def tem(marca):
    return f"(not ((#title_text - '{marca}') = #title_text))"


def nao_tem(marca):
    return f"((#title_text - '{marca}') = #title_text)"


def view(expr, alvo):
    return {"binding_name": "#null", "binding_type": "view", "source_property_name": expr, "target_property_name": alvo, "binding_condition": "always"}


def fundo(mod, nome):
    return {"fundo": {"type": "image", "texture": f"textures/ui/guia_{mod}/{nome}", "size": CHEIO, "layer": 1}}


def painel(mod, lingua):
    """As abas à esquerda; a página (264 x 200) sai da aba ligada, deslocada para sempre cair no mesmo lugar."""
    m = MODS[mod]
    passo = min(28, 200 // (len(m["abas"]) + 1))
    alto = passo - (2 if passo == 28 else 1)
    grupo = f"guia_{mod}_{lingua}"
    linhas = []
    for i, (pag, *nomes) in enumerate(m["abas"]):
        pagina = {"pagina": {"type": "image", "texture": f"textures/ui/guia_{mod}/{pag}_{lingua}", "size": [264, 200], "bilinear": True, "layer": 4,
                             "offset": [120, -passo * i], **CANTO}}
        estados = [{e: {"type": "panel", "size": CHEIO, "controls": [fundo(mod, "aba_atual"), pagina] if e.startswith("checked")
                        else [fundo(mod, "aba_hover" if e.endswith("hover") else "aba")]}}
                   for e in ("unchecked", "checked", "unchecked_hover", "checked_hover", "unchecked_locked", "checked_locked",
                             "unchecked_locked_hover", "checked_locked_hover")]
        linhas.append({f"linha_{pag}": {"type": "panel", "size": [114, passo], "controls": [
            {f"chave_{pag}@common.toggle": {"$radio_toggle_group": True, "$toggle_name": grupo, "$toggle_group_forced_index": i,
                                            "size": [114, alto], "layer": 2, **CANTO, "controls": estados}},
            {"rotulo": {"type": "panel", "size": [114, alto], "layer": 6, **CANTO, "controls": [
                {"icone": {"type": "image", "texture": f"textures/ui/guia_{mod}/ic_{pag}", "size": [17, 17], "bilinear": True, "keep_ratio": True,
                           "layer": 3, "offset": [5, -1], **MEIO}},
                {"texto": {"type": "label", "text": nomes[lingua == "en"], "color": ESCURO, "layer": 3, "offset": [27, -1], **MEIO}}]}}]}})
    linhas.append({"linha_fechar": {"type": "panel", "size": [114, passo], "controls": [
        {"fechar@common.button": {"$pressed_button_name": "button.menu_exit", "size": [114, alto], "layer": 2, **CANTO,
                                  "default_control": "default", "hover_control": "hover", "pressed_control": "pressed", "controls": [
            {n: fundo(mod, t)["fundo"]} for n, t in (("default", "aba"), ("hover", "aba_hover"), ("pressed", "aba_hover"))] + [
            {"texto": {"type": "label", "text": "Fechar" if lingua == "pt" else "Close", "color": ESCURO, "layer": 3, "offset": [6, -1], **MEIO}}]}}]}})
    return {"type": "panel", "size": CHEIO, "controls": [
        {"cinza": {"type": "image", "texture": "textures/ui/White", "color": [0.776, 0.776, 0.776], "size": CHEIO, "layer": 0}},
        {"corpo": {"type": "stack_panel", "orientation": "vertical", "size": [114, passo * len(linhas)], "layer": 1, **CANTO, "controls": linhas}}]}


def janela(mod, lingua):
    return {"$title_panel": "common_dialogs.standard_title_label", "$title_size": ["100% - 15px", 10], "$title_max_size": ["100% - 15px", 10],
            "size": [400, 236], "$text_name": MODS[mod]["nome"][lingua == "en"], "$title_text_binding_type": "none",
            "$child_control": f"server_form.guia_{mod}_{lingua}_painel", "layer": 2}


def telas():
    """As peças de ui/server_form.json que os quatro pacotes levam iguais."""
    controles = [{"elev_vanilla_wrap": {"type": "panel", "size": CHEIO, "bindings": [TITULO, view(nao_tem(MARCA), "#visible")],
                                        "controls": [{"long_form@server_form.long_form": {}}]}}]
    pecas = {}
    for mod, m in MODS.items():
        for lingua, marca in LINGUA.items():
            nome = f"guia_{mod}_{lingua}"
            pecas[f"{nome}@common_dialogs.main_panel_no_buttons"] = janela(mod, lingua)
            pecas[f"{nome}_painel"] = painel(mod, lingua)
            controles.append({f"porta_{nome}": {"type": "stack_panel", "size": [400, 236], "collection_name": "guia_porta", "layer": 2,
                "factory": {"name": "buttons", "control_name": f"server_form.{nome}"},
                "bindings": [TITULO, view(f"(1 * {tem(MARCA + m['letra'] + '§r' + marca)})", "#collection_length")]}})
    return {
        "main_screen_content": {"type": "panel", "size": [0, 0], "controls": [{"server_form_factory": {"type": "factory", "control_ids": {
            "long_form": "@server_form.elev_long_form_router", "custom_form": "@server_form.custom_form"}}}]},
        "elev_long_form_router": {"type": "panel", "size": CHEIO, "controls": controles},
        **pecas,
    }


def grava(p, texto):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(texto, encoding="utf-8")


def js(o):
    return json.dumps(o, ensure_ascii=False, indent=1) + "\n"


def packs():
    modelo = (AQUI / "guia.js").read_text(encoding="utf-8")
    for mod, m in MODS.items():
        bp, rp = RAIZ / m["bp"], RAIZ / m["rp"]
        nome = m["item"].split(":")[1]
        script = modelo
        for k, v in {"@ITEM@": m["item"], "@CHAVE@": m["chave"], "@LETRA@": m["letra"], "@MARCA@": MARCA}.items():
            script = script.replace(k, v)
        grava(bp / "scripts/guia.js", script)
        grava(bp / f"items/{nome}.json", js({"format_version": "1.21.90", "minecraft:item": {
            "description": {"identifier": m["item"], "menu_category": {"category": "items"}},
            "components": {"minecraft:icon": m["item"].replace(":", "_"), "minecraft:display_name": {"value": m["chave"] + ".item"},
                           "minecraft:max_stack_size": 1, "minecraft:use_modifiers": {"use_duration": 0.1, "movement_modifier": 1.0}, m["item"]: {}}}}))
        grava(bp / f"recipes/{nome}.json", js({"format_version": "1.21.10", "minecraft:recipe_shapeless": {
            "description": {"identifier": m["item"]}, "tags": ["crafting_table"], "unlock": [{"item": "minecraft:book"}],
            "ingredients": [{"item": i} for i in ["minecraft:book", *m["copia"]]], "result": {"item": m["item"], "count": 1}}}))
        if mod != "organizador":
            grava(rp / "ui/server_form.json", json.dumps({"namespace": "server_form", **telas()}, ensure_ascii=False, separators=(",", ":")) + "\n")
    subprocess.run([sys.executable, str(RAIZ / "organizador/tools/make_ui.py")], check=True)  # soma `telas()` às telas dele


def imagens(material):
    sys.path.insert(0, str(material))
    from PIL import Image
    import paginas, base  # nesta ordem: o base põe no caminho uma pasta que tem outro paginas.py
    for mod, m in MODS.items():
        pasta = RAIZ / m["rp"] / f"textures/ui/guia_{mod}"
        shutil.rmtree(pasta, ignore_errors=True)
        pasta.mkdir(parents=True)
        g = paginas.G[mod]
        assert [p[0] for p in g["pags"]] == [a[0] for a in m["abas"]] and [p[1] for p in g["pags"]] == [a[1:] for a in m["abas"]], mod
        for pag, _, _, icone in g["pags"]:
            base.icone(icone, 17).save(pasta / f"ic_{pag}.png", optimize=True)
            for lingua in ("pt", "en"):
                # RGBA como as do Pilar, que já abriram certas no jogo (com paleta de 256 cores ficaria menor, mas nunca foi visto numa tela)
                Image.open(material / f"pagina/out/{mod}/{pag}_{lingua}.png").convert("RGBA").save(pasta / f"{pag}_{lingua}.png", optimize=True)
        for nome, (meio, luz, sombra) in {"aba": ("#d0d1d4", "#ececec", "#58585a"), "aba_hover": ("#e6e8eb", "#ffffff", "#58585a"), "aba_atual": g["aba"]}.items():
            im = Image.new("RGB", (8, 8), "#1e1e1f")
            im.paste(luz, (1, 1, 7, 7)); im.paste(meio, (2, 2, 6, 5)); im.paste(sombra, (1, 5, 7, 7))
            im.save(pasta / f"{nome}.png")
            grava(pasta / f"{nome}.json", '{"nineslice_size": [2, 2, 2, 3], "base_size": [8, 8]}\n')
        base.livro(mod).save(RAIZ / m["rp"] / f"textures/items/{m['item'].replace(':', '_')}.png")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        imagens(Path(sys.argv[1]).resolve())
    packs()
    print("ok")
