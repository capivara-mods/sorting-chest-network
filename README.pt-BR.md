<div align="center">

<img src="docs/images/logo.png" width="128" alt="Logo do Sorting Chest Network">

# Sorting Chest Network

**Baús que se organizam sozinhos no Minecraft Bedrock: jogue tudo num baú e os tubos levam cada item para o lugar certo.**

[![CurseForge](https://img.shields.io/badge/CurseForge-baixar-F16436)](https://www.curseforge.com/minecraft-bedrock/addons/sorting-chest-network)
[![Minecraft Bedrock](https://img.shields.io/badge/Minecraft%20Bedrock-26.70%2B-3C8527)](#requisitos)
[![Idiomas](https://img.shields.io/badge/Idiomas-EN%20|%20PT--BR-C87A3C)](#guia-dentro-do-jogo)
[![Licença](https://img.shields.io/badge/Licença-Todos%20os%20direitos%20reservados-lightgrey)](LICENSE)

[English](README.md) · **Português**

<img src="docs/images/cover.webp" alt="Capa do Sorting Chest Network: um Baú Organizador com tubos até uma fileira de baús" width="100%">

</div>

## Baixar

**[Baixe no CurseForge](https://www.curseforge.com/minecraft-bedrock/addons/sorting-chest-network)**, abra o arquivo `.mcaddon` e o Minecraft importa os dois pacotes. Depois ligue o pacote de comportamento e o de recursos nas configurações do mundo.

### Requisitos

- Minecraft Bedrock 26.70 ou mais novo.
- Sem cheats, comandos nem opções experimentais.
- Funciona em mundo de um jogador e em servidor dedicado.

## O que ele faz

- **Um baú para tudo.** A cada 2 segundos o Baú Organizador manda até 8 pilhas pelos tubos, cada uma para o baú que a recebe.
- **Você decide o que vai onde.** O Mapeador define itens exatos, categorias inteiras ou sobras para cada baú.
- **Buscar item.** Tudo o que está na rede numa grade só, com ícone e quantidade. Filtra enquanto você digita e puxa quanto quiser para o inventário.
- **Dividir a rede.** Escolha com barras quantos baús cada categoria ganha. Ele grava as regras e arruma o que já está guardado.
- **Mapear pelo conteúdo.** Um botão configura todo baú sem regra a partir do que já tem dentro.
- **Salas grandes.** Até 128 baús e 256 condutores por rede. Baú duplo, baú com armadilha e barril funcionam.

<table>
  <tr>
    <td width="50%"><img src="docs/images/sorting-chest.webp" alt="O Baú Organizador ao lado dos tubos"></td>
    <td width="50%"><img src="docs/images/sorting-pipes.webp" alt="Condutores encaixando em todas as direções"></td>
  </tr>
  <tr>
    <td align="center"><sub>O Baú Organizador</sub></td>
    <td align="center"><sub>Os tubos encaixam sozinhos</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/mapper.webp" alt="O Mapeador e a tela de regras do baú"></td>
    <td width="50%"><img src="docs/images/find-item.webp" alt="A tela Buscar item"></td>
  </tr>
  <tr>
    <td align="center"><sub>Defina as regras do baú</sub></td>
    <td align="center"><sub>Buscar item</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/split.webp" alt="Barras para dividir a rede"></td>
    <td width="50%"><img src="docs/images/recipes.webp" alt="Receitas na mesa de trabalho"></td>
  </tr>
  <tr>
    <td align="center"><sub>Dividir a rede</sub></td>
    <td align="center"><sub>Receitas</sub></td>
  </tr>
</table>

## Receitas

- **Baú Organizador:** um baú no meio, 4 barras de cobre nos cantos e 4 redstones nos lados.
- **Condutor** (×8): 6 barras de cobre (linhas de cima e de baixo), 2 vidros e 1 redstone no meio.
- **Mapeador:** um papel no meio e 4 redstones em volta.

## Guia dentro do jogo

<img src="docs/images/guide.webp" alt="O livro-guia aberto (em inglês), com abas à esquerda e uma página com imagens" width="100%">

Todo jogador ganha um livro-guia na primeira entrada, em português ou inglês, conforme o idioma do jogo. Perdeu? Faça outro: livro + Condutor.

## Bom saber

- No Minecraft 26.50 e 26.60, use a versão 1.1.2.
- O **Desfazer** de Dividir a rede volta as regras antigas, mas não devolve os itens. Copie o mundo antes de usar numa sala grande.

## Desenvolvimento

Precisa de Node 22 ou mais novo. Os scripts que desenham as texturas usam Python 3 com Pillow.

```sh
npm test                  # sem dependências para instalar
bash tools/build.sh       # testa e empacota em dist/
```

O build gera `dist/sorting-chest-network-<versão>.mcaddon`, para importar no Minecraft, e `dist/sorting-chest-network-server.tgz`, com as duas pastas para um servidor dedicado.

### Refazer texturas e modelos

```sh
python3 tools/make_textures.py   # texturas dos blocos, itens e pacotes
python3 tools/make_models.py     # modelos dos tubos
python3 tools/make_ui.py         # as telas (ui/server_form.json)
```

### Como é feito

- **Pacote de comportamento** (`packs/organizador_bp`): a rede, a separação e as telas, com a Script API. As regras são funções simples em `scripts/lib`.
- **Pacote de recursos** (`packs/organizador_rp`): modelos dos tubos, texturas, textos e as telas. O `tests/json_ui.js` simula as telas do jogo nos testes.
- O `scripts/lib/servidor_mods.js` e o `servidor_icones.js` estão vazios de propósito: um servidor pode listar ali os add-ons dele, com os ícones.
- A janela do guia (`ui/server_form.json`) é igual nos nossos quatro add-ons, para cada guia abrir certo quando estão juntos. Mude nos quatro ou em nenhum.
- Os textos que o jogador vê ficam nos arquivos `.lang`, nos dois idiomas.

## Licença

© 2026 Adriano Rodrigues. [Todos os direitos reservados](LICENSE): não republique nem reaproveite o código, a arte ou os sons sem permissão por escrito.

A tela Buscar item é adaptada do [Chest-UI](https://github.com/Herobrine643928/Chest-UI), de LeGend077 e Herobrine643928. Essa parte continua sob a [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Não é um produto oficial do Minecraft. Não é aprovado pela Mojang ou pela Microsoft nem tem ligação com elas.
