"""Gera as texturas do Organizador de Baú (Pillow). Rodar da pasta do add-on:
    python3 tools/make_textures.py
Tudo desenhado aqui, pixel a pixel (nenhuma textura do jogo é copiada).
"""
from PIL import Image, ImageDraw
import os

RP = os.path.join(os.path.dirname(__file__), "..", "packs", "organizador_rp", "textures")


def salva(im, *partes):
    p = os.path.join(RP, *partes)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p)


def px(rects, n=16):
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for x, y, w, h, c in rects:
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
    return im


def cobre(d, ox, oy):
    """Chapa de cobre 16x16: borda escura, luz em cima/esquerda, manchas de oxidação leve e 4 rebites."""
    d.rectangle([ox, oy, ox + 15, oy + 15], fill="#c8692f")
    d.rectangle([ox, oy, ox + 15, oy + 15], outline="#6e3416")
    for i in range(1, 15):
        d.point((ox + i, oy + 1), fill="#f0a874")
        d.point((ox + 1, oy + i), fill="#e48a52")
        d.point((ox + i, oy + 14), fill="#8f4520")
        d.point((ox + 14, oy + i), fill="#a5501f")
    for (x, y) in [(4, 5), (5, 5), (9, 3), (10, 9), (11, 9), (6, 11), (7, 8)]:
        d.point((ox + x, oy + y), fill="#b65a26")
    for (x, y) in [(5, 4), (10, 8), (7, 10)]:
        d.point((ox + x, oy + y), fill="#e0864c")
    for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:
        d.point((ox + x, oy + y), fill="#ffd2a8")
        d.point((ox + x + 1, oy + y + 1), fill="#7a3a1a")


def vidro(d, ox, oy):
    """Vidro no estilo do jogo: quase transparente, moldura clara com cantos mais escuros e dois riscos de brilho."""
    d.rectangle([ox, oy, ox + 15, oy + 15], fill=(206, 238, 246, 46))
    for i in range(16):
        for (x, y) in [(i, 0), (0, i), (i, 15), (15, i)]:
            d.point((ox + x, oy + y), fill=(236, 248, 252, 230))
    for (x, y) in [(0, 0), (15, 0), (0, 15), (15, 15)]:
        d.point((ox + x, oy + y), fill=(170, 205, 214, 255))
    for (x, y) in [(3, 2), (2, 3), (4, 2), (2, 4), (11, 12), (12, 11), (13, 10)]:
        d.point((ox + x, oy + y), fill=(255, 255, 255, 220))


def redstone(d, ox, oy):
    """Fio de redstone aceso: vermelho vivo com pontos claros e escuros."""
    d.rectangle([ox, oy, ox + 15, oy + 15], fill="#e0281c")
    for (x, y) in [(2, 3), (7, 1), (12, 5), (4, 9), (10, 12), (14, 14), (1, 13), (8, 7)]:
        d.point((ox + x, oy + y), fill="#ff7a5c")
        d.point((ox + x + 1, oy + y + 1), fill="#9e150e")


# Condutor: 32x32 = vidro | cobre / redstone | (vazio)
im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
vidro(d, 0, 0)
cobre(d, 16, 0)
redstone(d, 0, 16)
salva(im, "blocks", "org_condutor.png")

# Selo de cobre em cima do Baú Organizador: 32x16 = cobre | redstone
im = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
cobre(d, 0, 0)
redstone(d, 16, 0)
salva(im, "entity", "org_selo.png")

# Ícones (o mesmo desenho do design)
salva(px([(1, 2, 14, 13, "#2a1a0c"), (2, 3, 12, 11, "#9c6a35"), (2, 3, 12, 4, "#b07a40"), (2, 7, 12, 1, "#2a1a0c"),
          (2, 3, 12, 1, "#e89a62"), (2, 13, 12, 1, "#c0652e"), (2, 3, 1, 11, "#c0652e"), (13, 3, 1, 11, "#c0652e"),
          (7, 6, 2, 3, "#d9d9d9"), (7, 8, 2, 1, "#e53935")]), "items", "org_bau.png")
# Mapeador 32x32: prancheta de madeira com veio, papel com sombra e canto dobrado, prendedor de cobre
# com mola, rebites e ponto de redstone, e a lista com dois ✓ verdes e um ✗ vermelho.
def mapeador32():
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    P = d.point
    # prancheta (cantos arredondados)
    d.rectangle([3, 4, 28, 30], fill="#2e1b0c")
    for (x, y) in [(3, 4), (28, 4), (3, 30), (28, 30)]:
        P((x, y), fill=(0, 0, 0, 0))
    d.rectangle([4, 5, 27, 29], fill="#8b5a2b")
    for x in range(4, 28):  # veio da madeira
        if x % 5 == 1:
            d.line([(x, 6), (x, 28)], fill="#7f5226")
        if x % 7 == 3:
            d.line([(x, 9), (x, 24)], fill="#96632f")
    d.line([(4, 5), (27, 5)], fill="#b07a40")
    d.line([(4, 5), (4, 29)], fill="#a8743c")
    d.line([(4, 29), (27, 29)], fill="#5e3b1a")
    d.line([(27, 6), (27, 29)], fill="#5e3b1a")
    # papel
    d.rectangle([6, 8, 25, 27], fill="#f6efdc")
    d.line([(6, 8), (25, 8)], fill="#fffaf0")
    d.line([(25, 9), (25, 27)], fill="#dccfae")
    d.line([(7, 27), (25, 27)], fill="#dccfae")
    for (x, y) in [(25, 27), (24, 27), (25, 26)]:
        P((x, y), fill="#8b5a2b")
    for (x, y) in [(24, 26), (23, 26), (24, 25)]:
        P((x, y), fill="#c9bb96")
    # lista: ✓ ✓ ✗
    def check(y):
        for (x, dy) in [(8, 2), (9, 3), (10, 2), (11, 1), (12, 0)]:
            P((x, y + dy), fill="#2f9e44")
            P((x, y + dy + 1), fill="#1f6e2f")
    def xis(y):
        for i in range(4):
            P((8 + i, y + i), fill="#d23b2f")
            P((11 - i, y + i), fill="#d23b2f")
        P((9, y + 1), fill="#9e1f17")
        P((10, y + 2), fill="#9e1f17")
    def texto(y, n1, n2):
        d.line([(14, y + 1), (14 + n1, y + 1)], fill="#8f8366")
        d.line([(14, y + 3), (14 + n2, y + 3)], fill="#b5aa8b")
    check(11); texto(11, 9, 6)
    check(16); texto(16, 7, 8)
    xis(21); texto(21, 8, 5)
    # prendedor de cobre
    d.rectangle([11, 1, 20, 7], fill="#5a2c14")
    d.rectangle([12, 2, 19, 6], fill="#d9773a")
    d.line([(12, 2), (19, 2)], fill="#f6b27e")
    d.line([(12, 6), (19, 6)], fill="#a5501f")
    d.rectangle([14, 3, 17, 4], fill="#5a2c14")
    for (x, y) in [(12, 5), (19, 5)]:
        P((x, y), fill="#ffd2a8")
    P((15, 5), fill="#e53935")
    P((16, 5), fill="#ff6b5c")
    return im


salva(mapeador32(), "items", "org_mapeador.png")

# Caixinha de carga (partícula): em tons de cinza para o jogo pintar com a cor da categoria
salva(px([
    (2, 3, 12, 11, "#3c3c3c"),                       # contorno
    (3, 4, 10, 9, "#d8d8d8"), (3, 4, 10, 1, "#ffffff"), (3, 4, 1, 9, "#f0f0f0"),
    (12, 4, 1, 9, "#a8a8a8"), (3, 12, 10, 1, "#a0a0a0"),
    (3, 7, 10, 1, "#8c8c8c"), (7, 4, 2, 9, "#b8b8b8"), (7, 7, 2, 1, "#ffffff"),   # fita e fecho
]), "particle", "org_carga.png")

# Item sem ícone conhecido: um "?" cinza (no lugar da barreira vermelha, que parecia erro)
salva(px([
    (3, 2, 10, 12, "#4a4a52"), (2, 3, 12, 10, "#4a4a52"), (3, 3, 10, 10, "#6b6b76"),
    (6, 4, 4, 1, "#e8e8f0"), (5, 5, 2, 1, "#e8e8f0"), (9, 5, 2, 2, "#e8e8f0"),
    (8, 7, 2, 1, "#e8e8f0"), (7, 8, 2, 1, "#e8e8f0"), (7, 10, 2, 2, "#e8e8f0"),
]), "ui", "org_sem_icone.png")

# Ícone dos packs
ic = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
ic.alpha_composite(Image.open(os.path.join(RP, "items", "org_bau.png")).resize((64, 64), Image.NEAREST))
for p in ("organizador_bp", "organizador_rp"):
    ic.save(os.path.join(RP, "..", "..", p, "pack_icon.png"))
print("texturas geradas")

# tela "Buscar item": painel e casa nas cores dos formulários novos do jogo. O painel estica pelo meio (nineslice).
salva(px([(0, 0, 16, 16, "#1e1e1f"), (1, 1, 14, 14, "#9a9fa3"), (2, 2, 12, 12, "#6b7175"), (2, 13, 12, 1, "#565b5f"), (1, 14, 14, 1, "#565b5f"),
          (0, 0, 1, 1, "#00000000"), (15, 0, 1, 1, "#00000000"), (0, 15, 1, 1, "#00000000"), (15, 15, 1, 1, "#00000000")]), "ui", "org_painel.png")
with open(os.path.join(RP, "ui", "org_painel.json"), "w") as f:
    f.write('{"nineslice_size": 4, "base_size": [16, 16]}\n')
casa = px([(0, 0, 24, 24, "#6b7175"), (1, 1, 22, 22, "#2b2e30"), (2, 2, 21, 21, "#8b9195"), (2, 2, 20, 20, "#43484b")], 24)
salva(casa, "ui", "org_casa.png")
salva(px([(0, 0, 24, 24, "#ffffff"), (1, 1, 22, 22, "#5a6165")], 24), "ui", "org_casa_h.png")  # com o mouse em cima
grade = Image.new("RGBA", (9 * 24, 5 * 24))  # as casas vazias atrás dos itens: uma figura só, em vez de 45 peças
for i in range(45):
    grade.paste(casa, (i % 9 * 24, i // 9 * 24))
salva(grade, "ui", "org_grade.png")


# tela "Dividir a rede": botões com face escura, verde (o principal) e os de − e + (apagados quando não dá para usar)
def botao(w, h, face, luz, sombra, sinal="", tinta="#1e1e1f"):
    im = Image.new("RGBA", (w, h), "#1e1e1f")
    d = ImageDraw.Draw(im)
    d.rectangle([1, 1, w - 2, h - 2], fill=luz)
    d.rectangle([2, 2, w - 2, h - 2], fill=face)
    d.rectangle([1, h - 3, w - 2, h - 2], fill=sombra)
    if sinal:
        cx, cy = w // 2, h // 2 - 1
        d.rectangle([cx - 4, cy - 1, cx + 3, cy], fill=tinta)
        if sinal == "+":
            d.rectangle([cx - 1, cy - 4, cx, cy + 3], fill=tinta)
    return im


for nome, cores in {"botao": ("#43484b", "#5d6367", "#2b2e30"), "botao_h": ("#5a6165", "#8b9297", "#2b2e30"),
                    "verde": ("#3c8527", "#63a64f", "#1d4d13"), "verde_h": ("#4b9b33", "#7cc067", "#1d4d13")}.items():
    salva(botao(16, 16, *cores), "ui", f"org_{nome}.png")
    with open(os.path.join(RP, "ui", f"org_{nome}.json"), "w") as f:
        f.write('{"nineslice_size": 4, "base_size": [16, 16]}\n')
for nome, sinal in {"menos": "-", "mais": "+"}.items():
    aceso, apagado = botao(16, 20, "#43484b", "#5d6367", "#2b2e30", sinal, "#ffffff"), botao(16, 20, "#6b6c6f", "#6b6c6f", "#5a5b5e", sinal, "#4a4b4d")
    salva(aceso, "ui", f"org_{nome}.png")
    salva(apagado, "ui", f"org_{nome}_off.png")
