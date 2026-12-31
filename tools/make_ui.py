"""Gera packs/organizador_rp/ui/server_form.json: a tela "baú" do "Buscar item" e as barras do "Dividir a rede" (fim do arquivo).

Ideia da grade de `form_buttons` num ActionForm: Chest-UI de Herobrine643928 (https://github.com/Herobrine643928/Chest-UI, CC-BY-4.0).

- `long_form` vira um roteador: título com FLAG mostra o baú, qualquer outro mostra o formulário
  normal (cópia do vanilla). O Elevador troca o `main_screen_content` e chama `long_form`, então
  os dois convivem.
- PESO: esconder uma tela não a deixa de montar, e montar é o que trava o jogo ao abrir. O maior peso era o formulário normal escondido atrás
  do baú: ele montava um botão completo do jogo para cada botão nosso (medido no jogo em 2026-12-30: 195 botões = 0,6 s, com ou sem as nossas
  casas). Agora ele nasce escondido e só conta os botões quando aparece (`BOTOES_NORMAIS`). E o baú fica atrás de "portas"
  (fábricas de 0 ou 1, como a do "Dividir a rede"): uma por tamanho de TAMANHOS, e o título diz qual abrir. Nada é montado nos formulários dos outros,
  e a rede pequena não paga pelas linhas da grande.
- Dentro de uma porta toda ligação leva "always", senão abre vazia (1.2.5 e 1.2.6), e as contas (`view`) podem só rodar depois do primeiro
  toque (1.2.7). Então o que aparece ao abrir (ícone, nome, resumo) vem direto do botão, sem conta.
- Botões na ordem de IDX (config.js): 9 abas, 5 botões de baixo, o resumo (só texto) e os itens.
  Abas e linha de baixo ficam paradas: `stack_panel` com `collection_name` e filhos com `collection_index`
  (o índice só é lido em filho DIRETO de um pai assim; num `panel` todas as casas mostram o botão 0).
  Os itens rolam em 9 colunas (`stack_panel`): casa escondida não ocupa lugar, então ao filtrar as de baixo sobem
  e coluna sem nada fica com largura 0: os resultados se juntam no canto de cima, à esquerda. As casas vazias são só a figura do fundo.
- Campo de busca: o texto digitado fica no `#item_name` do rótulo `org_digitado`, e cada casa se esconde se não o tem.
  Tudo no jogo do jogador, nada vai ao servidor. Padrão testado na 1.26.70.3 pela wiki mcbe-dev (regra INP-25).
- Abas: chaves de um grupo (só uma ligada), sem o servidor. `org_aba` vira a letra da aba ligada, e a casa se esconde se não a tem.
- Texto de cada item: BYTES_BUSCA bytes com os nomes para o filtro, "§z" + 4 letras de quantidade, 8 letras de aba, 5 algarismos do bloco em 3D
  (numero3D, icones.js) e o nome no idioma do jogador.
  Aba e botão: só o nome. Texto "" = nada ali.
  ATENÇÃO: '%.4s' corta em BYTES; código de cor (§) tem 2 bytes.
- Ícone: a imagem vem direto do botão. Nos blocos do Minecraft uma conta a esconde e põe o bloco em 3D (renderizador do inventário) no lugar:
  se a conta não rodar ao abrir, fica a imagem. Nas abas o bloco é fixo (ABAS_3D), sem conta.
"""
import json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "guias"))
from gerar import telas  # os guias dos nossos mods: os quatro pacotes levam as mesmas telas

FLAG = "§b§u§s§c§r"
FLAG_DIV = FLAG + "§d§r"
LETRAS = "ABCDEFGH"       # LETRAS_ABA (config.js): uma por aba depois de "Tudo"
COLS, LINHAS = 9, 7             # linhas à vista: abas, 5 de itens, botões
TAMANHOS = [5, 10, 15, 20, 30]  # LINHAS_BUSCA_TELA (config.js): linhas de itens de cada porta
BUSCA = 140                     # BYTES_BUSCA (config.js)
BARRA = 9                       # barra de rolagem
C, IC = 24, 20                     # casa e ícone (o inventário usa 18 e 16; maior para caber o número)
W = COLS * C
Y_G = 17
L_CAMPO = 94                    # largura do campo de busca

SEMPRE = {"binding_condition": "always"}  # sem isto as casas fixas abrem vazias na primeira vez
COL = {"binding_type": "collection", "binding_collection_name": "form_buttons", **SEMPRE}
PRESO = {"binding_type": "collection_details", "binding_collection_name": "form_buttons", **SEMPRE}  # sem isto o clique não diz qual botão foi
TEXTO = {"binding_name": "#form_button_text", **COL}


def view(expr, alvo, quando=SEMPRE):
    return {"binding_name": "#null", "binding_type": "view", "source_property_name": expr, "target_property_name": alvo, **quando}


def imagem(*contas):
    return {"img": {"type": "image", "size": [IC, IC], "layer": 6, "bindings": [
        PRESO,
        {"binding_name": "#form_button_texture", "binding_name_override": "#texture", **COL},
        {"binding_name": "#form_button_texture_file_system", "binding_name_override": "#texture_file_system", **COL}, *contas]}}


def bloco3d(aux, *ligacoes):
    """O desenho do inventário. `aux` é o número do item * 65536; 0 não desenha nada."""
    return {"bloco@beacon.item_renderer": {"size": [IC, IC], "layer": 6, "anchor_from": "center", "anchor_to": "center",
                                           "property_bag": {"#item_id_aux": aux}, "bindings": [*ligacoes]}}


ICONE = [imagem()]
TEM = view("(not (#form_button_text = ''))", "#visible")


def dica(*contas):
    """O nome ao passar o mouse: o texto do botão, ou o que a conta tirar dele."""
    texto = [TEXTO, *contas] if contas else [{**TEXTO, "binding_name_override": "#hover_text"}]
    return {"dica": {"type": "custom", "renderer": "hover_text_renderer", "allow_clipping": False, "layer": 30, "bindings": [PRESO, *texto]}}


def casa(ligacoes, texto_da_dica, icone, *mais):
    """Uma casa que se clica: o fundo e o destaque são os dois estados do botão; ícone e o resto ficam por cima dos dois."""
    return {
        "$pressed_button_name": "button.form_button_click", "size": [C, C], "layer": 1, "bindings": [PRESO, TEXTO, *ligacoes],
        "default_control": "default", "hover_control": "hover", "pressed_control": "hover",
        "controls": [
            {"default": {"type": "image", "texture": "textures/ui/org_casa", "size": [C, C], "layer": 1}},
            {"hover": {"type": "image", "texture": "textures/ui/org_casa_h", "size": [C, C], "layer": 1, "controls": [texto_da_dica]}},
            *icone, *mais,
        ]}


# ---------- abas ----------
def chave(grupo, ligada, passando, passando_ligada, **mais):
    """common.toggle de um grupo em que só uma fica ligada. Os três estados são listas de controles; desligada não desenha nada."""
    def est(c):
        return {"type": "panel", "size": ["100%", "100%"], "controls": c}
    return {"$radio_toggle_group": True, "$toggle_name": grupo, "$toggle_focus_enabled": False, "size": ["100%", "100%"], "layer": 2, **mais,
            "controls": [{n: est(c)} for n, c in (
                ("unchecked", []), ("checked", ligada), ("unchecked_hover", passando), ("checked_hover", passando_ligada),
                ("unchecked_locked", []), ("checked_locked", []), ("unchecked_locked_hover", []), ("checked_locked_hover", []))]}


def ligada_se(nome, alvo):
    """Lê se a chave `nome` está ligada."""
    return {"binding_type": "view", "source_control_name": nome, "source_property_name": "#toggle_state", "target_property_name": alvo, **SEMPRE}


DICA = dica()
BORDA = {"borda": {"type": "image", "size": ["100%", "100%"], "texture": "textures/ui/focus_border_white", "layer": 2}}


ABAS_3D = {0: 54, 2: 4, 3: 17}  # aba -> número do bloco de ITEM_ABA (icones.js): baú, pedregulho e tronco


def aba(k):
    """O escuro, a borda e o nome no alto da janela são partes do estado "ligada" da chave: aparecem sem conta nenhuma."""
    nome = {"nome": {"type": "label", "color": [1, 1, 1], "shadow": True, "layer": 2, "size": [W - L_CAMPO - 12, 10],
                     "anchor_from": "top_left", "anchor_to": "top_left", "offset": [-k * C, 3 - Y_G],
                     **({"text": "#form_button_text", "bindings": [PRESO, TEXTO]} if k else {"text": "#title_text", "bindings": [{"binding_name": "#title_text", **SEMPRE}]})}}
    escuro = {"escuro": {"type": "image", "texture": "textures/ui/white_background", "color": [0, 0, 0], "alpha": 0.35, "size": [C - 4, C - 4], "layer": 1}}
    return {"type": "panel", "size": [C, C], "layer": 1, "collection_index": k, "controls": [
        {"fundo": {"type": "image", "texture": "textures/ui/org_casa", "size": [C, C], "layer": 1}},
        {f"aba{k}@common.toggle": chave("org_abas", [escuro, BORDA, nome], [BORDA, DICA], [escuro, BORDA, nome, DICA], **{"$toggle_group_forced_index": k})},
        *([bloco3d(ABAS_3D[k] * 65536)] if k in ABAS_3D else ICONE),
    ]}


# A letra da aba ligada; "" em "Tudo". `'%.1s' * 'A'` é "A" e `'%.0s' * 'A'` é "".
ORG_ABA = {"org_aba": {"type": "panel", "size": [0, 0], "property_bag": {"#letra": "", **{f"#a{k}": False for k in range(1, COLS)}}, "bindings": [
    *[ligada_se(f"aba{k}", f"#a{k}") for k in range(1, COLS)],
    *[view(f"(('%.' + (#a{k} * 1) + 's') * '{LETRAS[k - 1]}')", f"#l{k}") for k in range(1, COLS)],
    view("(" + " + ".join(f"#l{k}" for k in range(1, COLS)) + ")", "#letra")]}}

# ---------- casa de item, que o campo de busca e a aba escondem ----------
CORTE = f"('%.{BUSCA}s' * #form_button_text)"
CABECA = f"('%.{BUSCA + 7}s' * #form_button_text)"   # "§z" ocupa 3 bytes, a quantidade 4
ATE_NOME = f"('%.{BUSCA + 7 + len(LETRAS)}s' * #form_button_text)"
ATE_3D = f"('%.{BUSCA + 12 + len(LETRAS)}s' * #form_button_text)"
# Sem "always": refeito só quando o texto digitado ou a aba mudam, não a cada quadro. Ao abrir nada está filtrado, então não faz falta.
# #nomes é o que se procura: os nomes do começo e o do fim, sem a quantidade nem o número do bloco.
MUDOU = {}
FILTRO = [
    {**view("#item_name", "#busca", MUDOU), "source_control_name": "org_digitado"},
    {**view("#letra", "#letra", MUDOU), "source_control_name": "org_aba"},
    view(f"({ATE_NOME} - {CABECA})", "#abas", MUDOU),
    view(f"({CORTE} + (#form_button_text - {ATE_3D}))", "#nomes", MUDOU),
    view("((not (#form_button_text = '')) and ((#busca = '') or (not ((#nomes - #busca) = #nomes))))", "#achou", MUDOU),
    view("((#letra = '') or (not ((#abas - #letra) = #abas)))", "#da_aba", MUDOU),
    view("(#achou and #da_aba)", "#visible", MUDOU),
]
# numero3D (icones.js): 50000 + número do bloco, ou 10000 sem 3D. O "0 +" faz o texto vazio virar 0: texto num campo de número pode fechar o jogo.
NUM = [TEXTO, view(f"(0 + ({ATE_3D} - {ATE_NOME}))", "#n")]
ICONE_ITEM = [
    imagem(*NUM, view("(not (#n > 10000))", "#visible")),
    bloco3d(0, PRESO, *NUM, view("((#n - 50000) * (65536 * (#n > 10000)))", "#item_id_aux")),
]
item = casa(FILTRO, dica(view(f"(#form_button_text - {ATE_3D})", "#hover_text", MUDOU)), ICONE_ITEM, {"qtd": {
    "type": "label", "offset": [-1, 0], "shadow": True, "text_alignment": "right",
    "anchor_from": "bottom_right", "anchor_to": "bottom_right", "color": "$tool_tip_text", "layer": 9,
    "text": "#qtd", "bindings": [PRESO, TEXTO, view(f"({CABECA} - {CORTE})", "#qtd")]}})


Y_ITENS, H_ITENS = Y_G + C + 2, (LINHAS - 2) * C
Y_BOTOES = Y_ITENS + H_ITENS + 2
ALTURA = Y_BOTOES + C
J_W, J_H = W + BARRA + 14, ALTURA + 11   # a janela, com a moldura
N_BOTOES = 5                             # IDX.mapear a IDX.voltar; o resumo é o botão seguinte

conteudo = lambda linhas: [
    ORG_ABA,
    {"campo@common.text_edit_box": {
        "$text_box_name": "#org_busca", "$text_edit_text_control": "org_digitado", "$text_edit_box_content_binding_type": "none",
        "$place_holder_text": "org.busca.campo", "max_length": 30, "size": [L_CAMPO, 15], "layer": 3,
        "anchor_from": "top_left", "anchor_to": "top_left", "offset": [W - L_CAMPO - 8, 0]}},
    {"fechar@common.close_button": {"$close_button_offset": [5, -4]}},
    {"abas": {"type": "stack_panel", "orientation": "horizontal", "size": [W, C], "collection_name": "form_buttons",
              "anchor_from": "top_left", "anchor_to": "top_left", "offset": [0, Y_G], "controls": [{f"c{k}": aba(k)} for k in range(COLS)]}},
    {"grade": {"type": "image", "texture": "textures/ui/org_grade", "size": [W, H_ITENS], "layer": 0,
               "anchor_from": "top_left", "anchor_to": "top_left", "offset": [0, Y_ITENS]}},
    {"rolagem@common.scrolling_panel": {
        "anchor_from": "top_left", "anchor_to": "top_left", "offset": [0, Y_ITENS], "size": [W + BARRA, H_ITENS],
        "$show_background": False, "$scrolling_content": f"server_form.org_itens_{linhas}",
        "$scroll_size": [5, "100%"], "$scroll_bar_left_padding_size": [2, 0], "$scroll_bar_right_padding_size": [0, 0]}},
    {"botoes": {"type": "stack_panel", "orientation": "horizontal", "size": [W, C], "collection_name": "form_buttons",
                "anchor_from": "top_left", "anchor_to": "top_left", "offset": [0, Y_BOTOES], "controls": [
                    *[{f"b{i}": {"type": "panel", "size": [C, C], "collection_index": COLS + i, "controls": [{"aperta@server_form.org_botao": {}}]}} for i in range(N_BOTOES)],
                    {"folga": {"type": "panel", "size": [4, C]}},
                    {"resumo": {"type": "label", "collection_index": COLS + N_BOTOES, "text": "#form_button_text", "color": [0.85, 0.85, 0.85], "layer": 9,
                                "text_alignment": "right", "offset": [0, (C - 10) // 2 + 1], "size": [W - N_BOTOES * C - 4, 10], "bindings": [PRESO, TEXTO]}}]}},
]

itens = lambda linhas: {
    "type": "stack_panel", "orientation": "horizontal", "use_child_anchors": True, "size": [W, "100%cm"], "anchor_from": "top_left", "anchor_to": "top_left",
    "controls": [{f"coluna{c}": {
        "type": "stack_panel", "orientation": "vertical", "size": ["100%cm", "100%c"],
        "anchor_from": "top_left", "anchor_to": "top_left", "collection_name": "form_buttons",
        "controls": [{f"i{r}@server_form.org_item": {"collection_index": COLS + N_BOTOES + 1 + r * COLS + c}} for r in range(linhas)]}} for c in range(COLS)],
}


def porta(linhas, n):
    """Monta o baú de `linhas` linhas só quando o título pede: nos outros formulários fica vazia."""
    return {f"org_porta_{linhas}": {
        "type": "stack_panel", "size": [J_W, J_H], "collection_name": "org_porta", "layer": 2,
        "factory": {"name": "buttons", "control_name": f"server_form.org_busca_{linhas}"},
        "bindings": [{"binding_name": "#title_text", **SEMPRE},
                     view(f"(1 * (not ((#title_text - '{FLAG}§{n}§r') = #title_text)))", "#collection_length")]}}


def janela(linhas):
    return {"type": "image", "texture": "textures/ui/org_painel", "size": [J_W, J_H],
            "controls": [{"conteudo": {"type": "panel", "size": [W + BARRA, ALTURA], "layer": 1, "controls": conteudo(linhas)}}]}


# ---------- "Dividir a rede": um ModalForm com uma barra (slider do jogo) por categoria ----------
# As linhas são feitas pela fábrica do formulário, uma por barra, como no vanilla: só o desenho em volta é nosso.
# Não desenhar listas (dropdown) do formulário com botões próprios: fora do controle `dropdown` do jogo, os rádios de todas as
# listas caem num grupo só, e a tela com 84 delas travou e fechou o Minecraft (1.2.4).
# Cabe na tela mínima do celular (320 x 210).
LL, LH, VISTAS = 300, 24, 6          # largura e altura da linha, linhas à vista
BX, BW = 142, 156                    # a barra na linha (o controle do jogo deixa 5 de folga de cada lado)
D_W, D_Y = LL + 10, 26
D_ACOES = D_Y + VISTAS * LH + 4
D_ALT = D_ACOES + 17
CANTO = {"anchor_from": "top_left", "anchor_to": "top_left"}
DET = [{"binding_type": "collection_details", "binding_collection_name": "custom_form", **SEMPRE}]


def campo(nome):
    return {"binding_name": nome, "binding_type": "collection", "binding_collection_name": "custom_form", **SEMPRE}


# TODA ligação daqui para baixo leva "always": nas peças que uma fábrica cria com a janela já aberta (org_porta, org_lista), o jogo
# não lê a primeira vez das outras, e nome, número e posição da barra ficam vazios (1.2.5 e 1.2.6).
# E nenhuma conta (`view`) nelas: mesmo com "always" ela só roda depois do primeiro toque (xadrez rosa na 1.2.7).
# O ícone vem num `label` antes de cada barra: não ocupa altura e desenha por cima da barra seguinte. O aviso do topo é um `header`.
org_icone = {
    "type": "panel", "size": [LL, 0],
    "controls": [{"img": {"type": "image", "size": [16, 16], "offset": [3, 3], "layer": 6, **CANTO,
                          "bindings": [*DET, {**campo("#custom_text"), "binding_name_override": "#texture"}]}}],
}
org_barra = {
    "type": "panel", "size": [LL, LH],
    "controls": [
        {"face": {"type": "image", "texture": "textures/ui/org_botao", "size": [LL, LH - 1], "layer": 1, **CANTO}},
        {"nome": {"type": "label", "text": "#custom_slider_text", "color": [1, 1, 1], "shadow": True, "font_scale_factor": 0.8, "size": [BX - 22, 8], "offset": [21, 3], "layer": 5, **CANTO,
                  "bindings": [*DET, campo("#custom_slider_text")]}},
        {"hoje": {"type": "label", "text": "#custom_tooltip_text", "color": [0.76, 0.77, 0.79], "font_scale_factor": 0.7, "size": [BX - 22, 8], "offset": [21, 13], "layer": 5, **CANTO,
                  "bindings": [*DET, campo("#custom_tooltip_text")]}},
        {"barra": {"type": "panel", "size": [BW, 16], "offset": [BX, 3], "layer": 5, **CANTO, "controls": [
            # as mesmas variáveis de server_form.custom_slider, sem o nome e o balão, que são os de cima
            {"controle@settings_common.option_slider_control": {
                "$enabled": True, "$option_enabled_binding_name": "", "$option_label": "#custom_slider_text", "$slider_name": "custom_slider",
                "$slider_value_binding_name": "#custom_slider_value", "$slider_tts_text_value": "#custom_slider_text_value",
                "$slider_binding_type": "collection", "$slider_binding_condition": "always", "$slider_collection_name": "custom_form",
                "$slider_timeout_binding_type": "collection", "$slider_timeout_binding_condition": "always", "$slider_timeout_binding_name": "#custom_slider_timeout"}}]}},
    ],
}
org_lista = {
    "type": "stack_panel", "orientation": "vertical", "size": [LL, "100%c"], **CANTO, "collection_name": "custom_form",
    "factory": {"name": "buttons", "control_ids": {"header": "@server_form.org_vazio", "label": "@server_form.org_icone", "slider": "@server_form.org_barra"}},
    "bindings": [{"binding_name": "#custom_form_length", "binding_name_override": "#collection_length", **SEMPRE}],
}


def rotulo(t, **mais):
    return {"type": "label", "text": t, "color": [1, 1, 1], "font_scale_factor": 0.8, "layer": 5, **mais}


d_conteudo = [
    {"titulo": {"type": "label", "text": "#title_text", "color": [1, 1, 1], "shadow": True, "layer": 2, "size": [D_W - 20, 10], "offset": [0, 2], **CANTO,
                "bindings": [{"binding_name": "#title_text", **SEMPRE}]}},
    {"fechar@common.close_button": {"$close_button_offset": [5, -4]}},
    {"topo": {"type": "stack_panel", "collection_name": "custom_form", "size": [D_W, 8], "offset": [0, 15], **CANTO,
              "controls": [{"aviso": rotulo("#custom_text", collection_index=0, size=[D_W, 8], bindings=[*DET, campo("#custom_text")])}]}},
    {"rolagem@common.scrolling_panel": {
        **CANTO, "offset": [0, D_Y], "size": [D_W, VISTAS * LH], "$show_background": False, "$scrolling_content": "server_form.org_lista",
        "$scroll_size": [5, "100%"], "$scroll_bar_left_padding_size": [2, 0], "$scroll_bar_right_padding_size": [0, 0]}},
    {"aplicar@common.button": {
        "$pressed_button_name": "button.submit_custom_form", "size": [D_W, 17], "offset": [0, D_ACOES], "layer": 2, **CANTO,
        "default_control": "default", "hover_control": "hover", "pressed_control": "hover",
        "controls": [{e: {"type": "panel", "size": ["100%", "100%"], "controls": [
            {"face": {"type": "image", "texture": "textures/ui/org_verde" + ("_h" if e == "hover" else ""), "size": ["100%", "100%"], "layer": 1}},
            {"texto": rotulo("#submit_text", text_alignment="center", size=["100% - 4px", 8], offset=[0, -1], bindings=[{"binding_name": "#submit_text", **SEMPRE}])},
        ]}} for e in ("default", "hover")]}},
]
dividir = {
    "custom_form": {
        "type": "panel",
        "controls": [
            {"custom_form@common_dialogs.main_panel_no_buttons": {  # o formulário normal (igual ao vanilla)
                "$title_panel": "common_dialogs.standard_title_label",
                "$title_size": ["100% - 15px", 10],
                "$title_max_size": ["100% - 15px", 10],
                "size": [225, 200],
                "$text_name": "#title_text",
                "$title_text_binding_type": "none",
                "$child_control": "server_form.custom_form_panel",
                "layer": 2,
                "bindings": [{"binding_name": "#title_text"}, view(f"((#title_text - '{FLAG_DIV}') = #title_text)", "#visible")]}},
            # fábrica de 0 ou 1: com outro formulário aberto, nada da nossa tela é montado
            {"org_porta": {
                "type": "stack_panel", "size": [D_W + 10, D_ALT + 10], "collection_name": "org_porta", "layer": 2,
                "factory": {"name": "buttons", "control_name": "server_form.org_dividir"},
                "bindings": [{"binding_name": "#title_text", **SEMPRE},
                             view(f"(1 * (not ((#title_text - '{FLAG_DIV}') = #title_text)))", "#collection_length")]}},
        ],
    },
    "org_dividir": {"type": "image", "texture": "textures/ui/org_painel", "size": [D_W + 10, D_ALT + 10],
                    "controls": [{"conteudo": {"type": "panel", "size": [D_W, D_ALT], "layer": 1, "controls": d_conteudo}}]},
    "org_lista": org_lista,
    "org_barra": org_barra,
    "org_icone": org_icone,
    "org_vazio": {"type": "panel", "size": [0, 0]},
}

# A lista de botões do formulário normal, igual à do vanilla, menos o "visible": escondida, ela não monta botão nenhum.
# Só funciona se o formulário já nascer com `visible: false` (regra BND-32 da wiki mcbe-dev, medida na 1.26.70.3).
BOTOES_NORMAIS = {"long_form_dynamic_buttons_panel": {
    "type": "stack_panel", "size": ["100% - 4px", "100%c"], "offset": [2, 0], "orientation": "vertical", "anchor_from": "top_middle", "anchor_to": "top_middle",
    "factory": {"name": "buttons", "control_ids": {
        "button": "server_form.dynamic_button", "label": "@server_form.dynamic_label", "header": "@server_form.dynamic_header",
        "divider": "@settings_common.option_group_section_divider"}},
    "collection_name": "form_buttons",
    "bindings": [{"binding_name": "#form_button_contents", "binding_name_override": "#collection_length", "binding_condition": "visible"}],
}}

ui = {
    "namespace": "server_form",
    # Sem a animação de abrir e fechar: as telas que ainda reabrem trocam na hora. Vale para todo formulário de servidor.
    # cache_screen: reabrir uma tela grande trava menos (212 -> 82 ms no teste da wiki mcbe-dev); aba, rolagem e texto voltam ao começo.
    "third_party_server_screen@common.base_screen": {
        "cache_screen": True,
        "$screen_content": "server_form.main_screen_content", "$screen_animations": [], "$background_animations": [],
        "button_mappings": [{"from_button_id": "button.menu_cancel", "to_button_id": "button.menu_exit", "mapping_type": "global"}]},
    "long_form": {
        "type": "panel",
        "controls": [
            {"long_form@common_dialogs.main_panel_no_buttons": {  # o formulário normal (igual ao vanilla)
                "$title_panel": "common_dialogs.standard_title_label",
                "$title_size": ["100% - 15px", 10],
                "$title_max_size": ["100% - 15px", 10],
                "size": [225, 200],
                "$text_name": "#title_text",
                "$title_text_binding_type": "none",
                "$child_control": "server_form.long_form_panel",
                "layer": 2, "visible": False,
                "bindings": [{"binding_name": "#title_text", **SEMPRE}, view(f"((#title_text - '{FLAG}') = #title_text)", "#visible")]}},
            *[porta(linhas, n) for n, linhas in enumerate(TAMANHOS)],
        ],
    },
    **BOTOES_NORMAIS,
    **{f"org_busca_{n}": janela(n) for n in TAMANHOS},
    **{f"org_itens_{n}": itens(n) for n in TAMANHOS},
    "org_item@common.button": item,
    "org_botao@common.button": casa([TEM], dica(), ICONE),
    **dividir,
    **telas(),
}

DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "packs", "organizador_rp", "ui", "server_form.json")
os.makedirs(os.path.dirname(DEST), exist_ok=True)
with open(DEST, "w", encoding="utf-8") as f:
    json.dump(ui, f, ensure_ascii=False, indent=1)
    f.write("\n")
print("ok:", os.path.relpath(DEST), f"(baú {J_W}x{J_H})")
