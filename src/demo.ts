// demo.ts — demonstração determinística e 100% offline do ARA 609.
// Lê os três feeds locais de exemplo/ (RSS + Atom + JSON Feed, com uma
// duplicata proposital) e o OPML de assinaturas, e mescla tudo no rio
// único. Nenhuma rede: os links de exemplo.invalid nunca são buscados.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  filtrar,
  mascararUrl,
  mesclar,
  parsearFeed,
  parsearOpml,
} from "./feeds.ts";
import type { Assinatura, RioUnico } from "./feeds.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
export const ARQUIVOS_DEMO = [
  "exemplo/diario-do-vale.rss",
  "exemplo/observatorio.atom",
  "exemplo/boletim.json",
];
export const OPML_DEMO = "exemplo/assinaturas.opml";
export const TERMO_DEMO = "chuva";

export interface ResultadoDemo {
  rio: RioUnico;
  assinaturas: Assinatura[];
  termo: string;
  filtrados: number;
}

export function executarDemo(): ResultadoDemo {
  const feeds = ARQUIVOS_DEMO.map((rel) =>
    parsearFeed(readFileSync(join(RAIZ, rel), "utf8")),
  );
  const rio = mesclar(feeds);
  const assinaturas = parsearOpml(readFileSync(join(RAIZ, OPML_DEMO), "utf8"));
  return {
    rio,
    assinaturas,
    termo: TERMO_DEMO,
    filtrados: filtrar(rio.itens, TERMO_DEMO).length,
  };
}

function hora(iso: string | null): string {
  if (!iso) return "sem data";
  // As datas da demo são -03:00; exibir no fuso de origem (UTC-3 fixo).
  const d = new Date(Date.parse(iso) - 3 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function relatorioDemo(demo: ResultadoDemo): string {
  const { rio, assinaturas } = demo;
  const linhas: string[] = [
    "ARA 609 · Coletor de Feeds — demo offline (exemplo/)",
    `Afluentes: ${rio.fontes.length} fontes · itens brutos: ${rio.totalBruto} · duplicatas removidas: ${rio.duplicatasRemovidas} · rio único: ${rio.itens.length} itens`,
    "",
    "Vazão por afluente (itens no rio único):",
    ...rio.fontes.map(
      (f) => `  ${f.fonte}: ${f.itens} itens (mais recente ${hora(f.maisRecente)})`,
    ),
    "",
    "Rio único (mais recente primeiro):",
    ...rio.itens.map(
      (it, i) => `  ${String(i + 1).padStart(2)}. [${hora(it.data)}] ${it.titulo} — ${it.fonte}`,
    ),
    "",
    `Filtro "${demo.termo}": ${demo.filtrados} de ${rio.itens.length} itens`,
    ...filtrar(rio.itens, demo.termo).map((it) => `  · ${it.titulo}`),
    "",
    `Assinaturas OPML (${assinaturas.length}):`,
    ...assinaturas.map((a) => `  ${a.nome} → ${mascararUrl(a.xmlUrl)}`),
  ];
  return linhas.join("\n") + "\n";
}

export function demoJson(demo: ResultadoDemo): unknown {
  return {
    ok: true,
    totalBruto: demo.rio.totalBruto,
    duplicatasRemovidas: demo.rio.duplicatasRemovidas,
    fontes: demo.rio.fontes,
    itens: demo.rio.itens,
    assinaturas: demo.assinaturas.map((a) => ({
      nome: a.nome,
      xmlUrl: mascararUrl(a.xmlUrl),
      htmlUrl: a.htmlUrl,
    })),
    filtro: { termo: demo.termo, encontrados: demo.filtrados },
  };
}
