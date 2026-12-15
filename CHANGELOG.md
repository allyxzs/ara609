# Changelog

## 1.0.0 — 2026-12-15

- Primeira versão do ARA 609 Coletor de Feeds.
- Parsers próprios (TypeScript, só stdlib do Node 22+, zero dependências)
  de RSS 2.0, Atom, JSON Feed e OPML de assinaturas.
- Normalização de itens (título, link, data, fonte, guid), deduplicação
  por guid/link normalizado, mescla ordenada por data (rio único),
  filtro por palavra-chave sem acento/caixa e estatísticas por fonte.
- CLI: `demo`, `coletar` (arquivos locais ou `--url` explícita),
  `filtrar`, `fontes`, `grafico`, `serve`, `--version`/`--help`.
- Carta hidrográfica web em `127.0.0.1:6090` com afluentes clicáveis,
  comporta de filtro e API JSON (`/api/health`, `/api/demo`,
  `/api/fontes`, `POST /api/filtrar`).
- Demo e testes 100% offline com os feeds locais de `exemplo/`
  (10 itens brutos, 1 duplicata proposital, rio único com 9).
- URLs com credencial/token sempre mascaradas na saída.
