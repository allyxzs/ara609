// main.ts — CLI do ARA 609 Coletor de Feeds.
//
//   bin/ara609 demo [--json]        demo offline com os feeds de exemplo/
//   bin/ara609 coletar [arquivos…]  mescla feeds locais no rio único
//   bin/ara609 coletar --url URL    busca UM feed externo (só com --url
//                                   explícita do usuário; URL mascarada
//                                   na saída se tiver credencial)
//   bin/ara609 filtrar <termo> [arquivos…]
//   bin/ara609 fontes [assinaturas.opml]
//   bin/ara609 grafico [arquivo]    SVG determinístico
//   bin/ara609 serve [--porta 6090] carta hidrográfica web local
//   bin/ara609 --version | --help
//
// Sem --url, nenhum byte sai desta máquina.

import { readFileSync, writeFileSync } from "node:fs";
import { demoJson, executarDemo, relatorioDemo, ARQUIVOS_DEMO, OPML_DEMO } from "./demo.ts";
import {
  ErroFeed,
  filtrar,
  mascararUrl,
  mesclar,
  parsearFeed,
  parsearOpml,
} from "./feeds.ts";
import type { FeedParseado, RioUnico } from "./feeds.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

export const VERSAO = "1.0.0";

const AJUDA = `ARA 609 · Coletor de Feeds ${VERSAO}
Todos os afluentes, um rio só.

RSS 2.0, Atom e JSON Feed mesclados num rio único deduplicado,
com parsers próprios em TypeScript (Node 22+, zero dependências).
Local e privado: sem --url explícita, nada sai desta máquina.

Uso:
  ./bin/ara609 demo                    demonstração offline (exemplo/)
  ./bin/ara609 demo --json             a mesma demo em JSON
  ./bin/ara609 coletar                 mescla os feeds de exemplo/
  ./bin/ara609 coletar a.rss b.atom    mescla arquivos locais
  ./bin/ara609 coletar --url URL       busca um feed externo (explícito)
  ./bin/ara609 filtrar chuva            itens com a palavra, na demo
  ./bin/ara609 filtrar mapa a.rss     idem, em arquivos locais
  ./bin/ara609 fontes                  assinaturas de exemplo/assinaturas.opml
  ./bin/ara609 fontes minhas.opml      assinaturas de um OPML seu
  ./bin/ara609 grafico                 imprime assets/grafico.svg
  ./bin/ara609 grafico arq.svg         grava o gráfico em arq.svg
  ./bin/ara609 serve                   carta web em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara609 serve --porta 6090      idem, noutra porta local
  ./bin/ara609 --version               versão
  ./bin/ara609 --help                  esta ajuda

URLs com token/senha são sempre mascaradas na saída (••••).
`;

function imprimirRio(rio: RioUnico): void {
  console.log(
    `${rio.fontes.length} afluentes · ${rio.totalBruto} itens brutos · ` +
      `${rio.duplicatasRemovidas} duplicatas removidas · rio único: ${rio.itens.length} itens`,
  );
  for (const fonte of rio.fontes) {
    console.log(`  ${fonte.fonte}: ${fonte.itens} itens`);
  }
  rio.itens.forEach((it, i) => {
    console.log(`${String(i + 1).padStart(2)}. [${it.data ?? "sem data"}] ${it.titulo} — ${it.fonte}`);
    if (it.link) console.log(`    ${mascararUrl(it.link)}`);
  });
}

function lerFeedsLocais(arquivos: string[]): FeedParseado[] {
  const lista = arquivos.length ? arquivos : ARQUIVOS_DEMO;
  return lista.map((caminho) => {
    let conteudo: string;
    try {
      conteudo = readFileSync(caminho, "utf8");
    } catch {
      throw new ErroFeed(`não consegui ler ${caminho}`);
    }
    const feed = parsearFeed(conteudo);
    if (feed.formato === "opml") {
      throw new ErroFeed(`${caminho} é OPML (assinaturas); use o comando fontes`);
    }
    return feed;
  });
}

async function coletarUrl(url: string): Promise<FeedParseado> {
  // Único caminho de rede do agente: URL que o próprio usuário passou.
  const resposta = await fetch(url, {
    headers: { "user-agent": `ara609/${VERSAO} (coletor local)` },
    signal: AbortSignal.timeout(15000),
  });
  if (!resposta.ok) {
    throw new ErroFeed(`HTTP ${resposta.status} ao buscar ${mascararUrl(url)}`);
  }
  return parsearFeed(await resposta.text());
}

export async function executar(argv: string[]): Promise<number> {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "-v":
      case "version":
        console.log(`ara609 ${VERSAO}`);
        return 0;
      case "demo": {
        const demo = executarDemo();
        if (args.includes("--json")) {
          console.log(JSON.stringify(demoJson(demo), null, 2));
        } else {
          process.stdout.write(relatorioDemo(demo));
        }
        return 0;
      }
      case "coletar": {
        const iUrl = args.indexOf("--url");
        if (iUrl >= 0) {
          const url = args[iUrl + 1];
          if (!url) throw new ErroFeed("coletar --url precisa da URL do feed");
          console.log(`Buscando feed externo indicado por você: ${mascararUrl(url)}`);
          imprimirRio(mesclar([await coletarUrl(url)]));
          return 0;
        }
        imprimirRio(mesclar(lerFeedsLocais(args.filter((a) => !a.startsWith("--")))));
        return 0;
      }
      case "filtrar": {
        const [termo, ...arquivos] = args;
        if (!termo) throw new ErroFeed("filtrar precisa de um termo: ./bin/ara609 filtrar chuva");
        const rio = mesclar(lerFeedsLocais(arquivos));
        const achados = filtrar(rio.itens, termo);
        console.log(`Filtro "${termo}": ${achados.length} de ${rio.itens.length} itens`);
        for (const it of achados) console.log(`  · ${it.titulo} — ${it.fonte}`);
        return 0;
      }
      case "fontes": {
        const caminho = args[0] ?? OPML_DEMO;
        let conteudo: string;
        try {
          conteudo = readFileSync(caminho, "utf8");
        } catch {
          throw new ErroFeed(`não consegui ler ${caminho}`);
        }
        const assinaturas = parsearOpml(conteudo);
        console.log(`${assinaturas.length} assinaturas em ${caminho}:`);
        for (const a of assinaturas) {
          console.log(`  ${a.nome} → ${mascararUrl(a.xmlUrl)}`);
        }
        return 0;
      }
      case "grafico": {
        const svg = gerarGrafico();
        if (args[0]) {
          writeFileSync(args[0], svg);
          console.log(`gráfico gravado em ${args[0]}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve": {
        const iPorta = args.indexOf("--porta");
        const porta = iPorta >= 0 ? Number(args[iPorta + 1]) : PORTA_PADRAO;
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          throw new ErroFeed(`porta inválida: ${args[iPorta + 1]}`);
        }
        servir(porta);
        return 0;
      }
      default:
        console.error(`comando desconhecido: ${comando}\n`);
        console.log(AJUDA);
        return 2;
    }
  } catch (erro) {
    console.error(`erro: ${erro instanceof Error ? erro.message : String(erro)}`);
    return 1;
  }
}

const ehPrincipal =
  process.argv[1] !== undefined &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (ehPrincipal) {
  executar(process.argv.slice(2)).then((codigo) => {
    if (process.argv[2] !== "serve") process.exit(codigo);
  });
}
