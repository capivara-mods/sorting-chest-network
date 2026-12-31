"""Gera o modelo do Condutor (packs/organizador_rp/models/blocks/org_condutor.geo.json).
    python3 tools/make_models.py

Eixos do modelo de bloco do Bedrock: o X cresce do LESTE para o OESTE e o Z do norte para o sul.
Então o braço leste ("e") fica no X negativo e o oeste ("w") no positivo.

O Condutor: miolo de vidro 6x6x6 no centro, um braço de vidro por lado ligado (osso com o nome do lado),
aro de cobre fino e vazado na emenda (um pouco maior encostado no baú), e o fio de redstone 2x2 passando pelo CENTRO do tubo, contínuo:
o pedaço do miolo encosta nos pedaços dos braços, então não aparece tracejado.
Textura 32x32: vidro em 0,0 | cobre em 16,0 | redstone em 0,16.
"""
import json
import os

SAIDA = os.path.join(os.path.dirname(__file__), "..", "packs", "organizador_rp", "models", "blocks", "org_condutor.geo.json")
VIDRO, COBRE, FIO = (0, 0), (16, 0), (0, 16)


def cubo(origin, size, regiao):
    return {"origin": origin, "size": size,
            "uv": {f: {"uv": list(regiao), "uv_size": [16, 16]} for f in ["north", "south", "east", "west", "up", "down"]}}


# Centro do bloco em px: x 0, y 8, z 0. Tubo de vidro 6 px (y 5..11), fio 2 px (y 7..9).
ossos = [{"name": "centro", "pivot": [0, 8, 0], "cubes": [
    cubo([-3, 5, -3], [6, 6, 6], VIDRO),
    cubo([-1, 7, -1], [2, 2, 2], FIO),
]}]

# Emenda: um aro de cobre fino em volta do tubo (só a moldura, vazado), na borda do bloco.
# Entre dois condutores (osso "<lado>_anel"): moldura 7x7 com barra de 0,75 px e 0,5 px de fundo
# (os dois condutores juntos dão 1 px). Encostado no baú (osso "<lado>_flange"): 8x8, barra de 1 px, 1 px de fundo.
CENTRO = (0, 8, 0)
# lado -> (eixo ao longo, borda do bloco, para dentro +1/-1). Lembrete: o leste é o X negativo.
LADOS = {"n": (2, -8, 1), "s": (2, 8, -1), "e": (0, -8, 1), "w": (0, 8, -1), "u": (1, 16, -1), "d": (1, 0, 1)}


def aro(lado, lado_ext, barra, fundo):
    eixo, borda, dentro = LADOS[lado]
    a1, a2 = [a for a in (0, 1, 2) if a != eixo]
    h = lado_ext / 2
    # 4 barras: duas inteiras (em a1) e duas entre elas (em a2)
    pecas = [
        ((-h, -h), (lado_ext, barra)), ((-h, h - barra), (lado_ext, barra)),
        ((-h, -h + barra), (barra, lado_ext - 2 * barra)), ((h - barra, -h + barra), (barra, lado_ext - 2 * barra)),
    ]
    r = []
    for (o1, o2), (t1, t2) in pecas:
        origem, tamanho = [0, 0, 0], [0, 0, 0]
        origem[eixo] = borda if dentro > 0 else borda - fundo
        tamanho[eixo] = fundo
        origem[a1], tamanho[a1] = CENTRO[a1] + o1, t1
        origem[a2], tamanho[a2] = CENTRO[a2] + o2, t2
        r.append(cubo(origem, tamanho, COBRE))
    return r


bracos = {
    "n": [cubo([-3, 5, -8], [6, 6, 5], VIDRO), cubo([-1, 7, -8], [2, 2, 7], FIO)],
    "s": [cubo([-3, 5, 3], [6, 6, 5], VIDRO), cubo([-1, 7, 1], [2, 2, 7], FIO)],
    "e": [cubo([-8, 5, -3], [5, 6, 6], VIDRO), cubo([-8, 7, -1], [7, 2, 2], FIO)],  # X negativo
    "w": [cubo([3, 5, -3], [5, 6, 6], VIDRO), cubo([1, 7, -1], [7, 2, 2], FIO)],    # X positivo
    "u": [cubo([-3, 11, -3], [6, 5, 6], VIDRO), cubo([-1, 9, -1], [2, 7, 2], FIO)],
    "d": [cubo([-3, 0, -3], [6, 5, 6], VIDRO), cubo([-1, 0, -1], [2, 7, 2], FIO)],
}
for lado, braco in bracos.items():
    ossos.append({"name": lado, "parent": "centro", "pivot": [0, 8, 0], "cubes": braco})
    ossos.append({"name": lado + "_anel", "parent": "centro", "pivot": [0, 8, 0], "cubes": aro(lado, 7, 0.75, 0.5)})
    ossos.append({"name": lado + "_flange", "parent": "centro", "pivot": [0, 8, 0], "cubes": aro(lado, 8, 1, 1)})

geo = {"format_version": "1.21.0", "minecraft:geometry": [{
    "description": {"identifier": "geometry.org_condutor", "texture_width": 32, "texture_height": 32,
                    "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
    "bones": ossos}]}
with open(SAIDA, "w") as f:
    f.write(json.dumps(geo, indent=2) + "\n")
print("modelo do condutor gerado")
