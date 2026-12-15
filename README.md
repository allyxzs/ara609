<p align="center">
  <img src="assets/demo.gif" alt="ARA 609 Coletor de Feeds — afluentes desaguando no rio único" width="820">
</p>

<p align="center">
  <img src="assets/logo.svg" alt="Logo do ARA 609" width="96" height="96">
</p>

<h1 align="center">ARA 609 · Coletor de Feeds</h1>

<p align="center"><em>Todos os afluentes, um rio só.</em></p>

<p align="center">
  RSS 2.0, Atom e JSON Feed mesclados num rio único deduplicado —<br>
  local, privado, TypeScript com zero dependências.
</p>

---

## O que faz

O **Coletor de Feeds** lê feeds de vários formatos e junta tudo numa
linha do tempo só, como afluentes desaguando num rio: cada fonte é um
córrego, os itens são boias datadas descendo o rio único.

- **Parsers próprios** (só stdlib do Node 22+, nenhuma dependência) de
  **RSS 2.0**, **Atom**, **JSON Feed** e **OPML** de assinaturas —
  CDATA, entidades HTML, datas RFC 822 e ISO 8601 incluídos.
- **Normalização** de cada item: título, link, data, fonte, guid e resumo.
- **Deduplicação** por guid **ou** link normalizado (host minúsculo, sem
  fragmento, sem parâmetros de rastreio `utm_*`/`fbclid`/`gclid`, sem
  barra final) — a mesma notícia republicada em dois feeds entra uma vez.
- **Mescla ordenada por data** (mais recente primeiro; sem data vai
  para o fim), **filtro por palavra-chave** sem acento nem caixa, e
  **estatísticas por fonte** (vazão de cada afluente).
- **Carta hidrográfica web** em `127.0.0.1:6090`: afluentes clicáveis,
  comporta de filtro e o rio de itens mesclados — sem CDN, sem fonte
  externa, sem nada sair da máquina.
- **Busca externa só com `--url` explícita** sua. Demo, testes e CI são
  100% offline. URLs com token/senha são **sempre mascaradas** na saída.

Não é IA nem nuvem: é uma ferramenta local e determinística de feeds.

## Exemplo real (demo offline)

A demo usa os três feeds locais de [`exemplo/`](exemplo/) — um RSS
(Diário do Vale, 4 itens), um Atom (Observatório do Rio, 3) e um JSON
Feed (Boletim da Bacia, 3) — com **uma duplicata proposital**: a notícia
"Nível do rio sobe 40 cm na ponte velha" aparece no RSS e no Atom com o
mesmo guid. Valores conferidos da saída real:

```console
$ ./bin/ara609 demo
ARA 609 · Coletor de Feeds — demo offline (exemplo/)
Afluentes: 3 fontes · itens brutos: 10 · duplicatas removidas: 1 · rio único: 9 itens

Vazão por afluente (itens no rio único):
  Diário do Vale: 4 itens (mais recente 15/12 06:40)
  Boletim da Bacia: 3 itens (mais recente 15/12 06:05)
  Observatório do Rio: 2 itens (mais recente 15/12 05:50)

Rio único (mais recente primeiro):
   1. [15/12 06:40] Nível do rio sobe 40 cm na ponte velha — Diário do Vale
   2. [15/12 06:30] Chuva forte fecha estrada do vale — Diário do Vale
   3. [15/12 06:05] Previsão: pancadas até o meio-dia — Boletim da Bacia
   4. [15/12 05:50] Sensor da foz volta a transmitir — Observatório do Rio
   5. [15/12 05:10] Feira de produtores abre às sete — Diário do Vale
   6. [14/12 22:15] Mutirão limpa margens no sábado — Boletim da Bacia
   7. [14/12 19:00] Mapa de afluentes ganha três nascentes — Observatório do Rio
   8. [14/12 17:45] Biblioteca recebe acervo de mapas antigos — Diário do Vale
   9. [14/12 12:00] Calendário de cheias atualizado — Boletim da Bacia

Filtro "chuva": 2 de 9 itens
  · Nível do rio sobe 40 cm na ponte velha
  · Chuva forte fecha estrada do vale

Assinaturas OPML (3):
  Diário do Vale → https://exemplo.invalid/feeds/diario.xml
  Observatório do Rio → https://exemplo.invalid/feeds/observatorio.atom
  Boletim da Bacia → https://exemplo.invalid/feeds/boletim.json?token=••••
```

Repare no `token=••••`: a assinatura do Boletim no OPML de exemplo tem
um parâmetro `token`, e ele nunca aparece na saída — nem na CLI, nem na
API, nem na interface.

<p align="center">
  <img src="assets/print.png" alt="Carta hidrográfica do ARA 609 com os três afluentes e o rio único" width="820">
</p>

<p align="center">
  <img src="assets/grafico.svg" alt="Gráfico gerado pelo próprio ARA 609: vazão por afluente" width="820">
</p>

O `assets/grafico.svg` acima é gerado pelo próprio código
(`./bin/ara609 grafico`), byte a byte determinístico: a espessura de
cada afluente é a vazão dele no rio único e as boias amarelas são os
9 itens mesclados.

## Como rodar (CLI)

Requer **Node 22+** (o TypeScript roda com o type stripping nativo;
não há build nem `npm install` — zero dependências).

```bash
./bin/ara609 demo                    # demonstração offline (exemplo/)
./bin/ara609 demo --json             # a mesma demo em JSON
./bin/ara609 coletar                 # mescla os feeds de exemplo/
./bin/ara609 coletar a.rss b.atom    # mescla arquivos locais seus
./bin/ara609 coletar --url https://exemplo.com/feed.xml
                                     # busca UM feed externo — só porque
                                     # você pediu explicitamente com --url
./bin/ara609 filtrar chuva           # itens com a palavra (demo)
./bin/ara609 filtrar mapa a.rss      # idem, em arquivos locais
./bin/ara609 fontes                  # assinaturas de exemplo/assinaturas.opml
./bin/ara609 fontes minhas.opml      # assinaturas de um OPML seu
./bin/ara609 grafico                 # imprime o SVG do mapa da bacia
./bin/ara609 grafico mapa.svg        # grava o gráfico em mapa.svg
./bin/ara609 serve                   # carta web em http://127.0.0.1:6090/
./bin/ara609 --version               # ara609 1.0.0
./bin/ara609 --help                  # ajuda completa
```

O formato de cada arquivo é detectado pelo conteúdo (RSS, Atom, JSON
Feed ou OPML), não pela extensão. OPML no `coletar` é recusado com
aviso — assinatura se lista com `fontes`.

## Interface web

```bash
./bin/ara609 serve
# ARA 609 · Coletor de Feeds em http://127.0.0.1:6090/ (Ctrl+C para parar)
```

A página é uma **carta hidrográfica**: papel quadriculado com curvas de
nível, rosa dos ventos, escala e cartouche de legenda. À esquerda, as
nascentes — cada fonte é um córrego sinuoso cuja espessura é a vazão;
**clique num afluente** para ver só os itens dele (clique de novo para o
rio inteiro). À direita, o **rio único** com os itens mesclados como
boias datadas. A **comporta** filtra por palavra-chave chamando a API
local. Tudo inline, sem CDN e sem fonte externa; o servidor escuta
**só em `127.0.0.1:6090`**.

## API JSON

| Rota | O que devolve |
| --- | --- |
| `GET /` | a carta hidrográfica (HTML) |
| `GET /api/health` | `{"ok":true,"servico":"ara609","porta":6090}` |
| `GET /api/demo` | rio único da demo: `totalBruto`, `duplicatasRemovidas`, `fontes`, `itens`, `assinaturas` (mascaradas), `filtro` |
| `GET /api/fontes` | estatísticas por fonte + assinaturas OPML mascaradas |
| `POST /api/filtrar` | corpo `{"termo":"chuva"}` → `{"ok":true,"termo":"chuva","total":2,"itens":[…]}` |

```bash
curl -s http://127.0.0.1:6090/api/health
curl -s -X POST http://127.0.0.1:6090/api/filtrar \
  -H 'content-type: application/json' -d '{"termo":"chuva"}'
```

## Estrutura

```
bin/ara609              lançador executável (sh → node src/main.ts)
src/feeds.ts            parsers RSS/Atom/JSON Feed/OPML, dedupe, mescla, filtro
src/demo.ts             demo offline determinística sobre exemplo/
src/grafico.ts          gera assets/grafico.svg (determinístico)
src/pagina.ts           carta hidrográfica (HTML/CSS/JS inline)
src/servidor.ts         HTTP local 127.0.0.1:6090 + API JSON
src/main.ts             CLI
exemplo/                diario-do-vale.rss · observatorio.atom ·
                        boletim.json · assinaturas.opml
tests/                  feeds · demo/CLI · servidor (node --test)
tools/make_assets.py    gera print.png e demo.gif (Pillow, só p/ assets)
assets/                 logo.svg · print.png · demo.gif · grafico.svg
```

## Testes

```bash
make test     # node --test tests/*.test.ts  (24 testes)
make demo     # demonstração offline
make grafico  # regenera assets/grafico.svg
make check    # testes + grafico com diff byte a byte + demo
make assets   # regenera print.png/demo.gif (requer Pillow)
make serve    # carta web em 127.0.0.1:6090
```

Os testes cobrem os quatro parsers, normalização de link/data,
mascaramento de credencial, deduplicação por guid e por link, ordem do
rio, filtro sem acento, a demo (10 brutos → 1 duplicata → 9 no rio),
a CLI de ponta a ponta e o servidor (`/api/health`, `/api/demo`,
`/api/fontes`, `POST /api/filtrar`, 404). **Nenhum teste toca a rede.**

## Privacidade

- Local e privado por desenho: sem `--url` explícita, **nenhum byte sai
  da máquina** — demo, testes, CI e servidor trabalham só com arquivos
  locais e `127.0.0.1`.
- O único caminho de rede é `coletar --url <URL que você digitou>`,
  com timeout de 15 s; a URL é mascarada em qualquer saída se tiver
  token, senha ou chave.
- Nada é gravado em disco pelo agente: coletar/filtrar só imprimem.
- Os links de `exemplo/` apontam para `exemplo.invalid` e nunca são
  buscados.

## Licença

[MIT](LICENSE) © 2026 allyxzs. Parte da família **ARA** — agentes
locais e privados, um especialista por número.
