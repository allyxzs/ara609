// feeds.ts — núcleo do ARA 609 Coletor de Feeds.
//
// Parsers próprios (só stdlib) de RSS 2.0, Atom, JSON Feed e OPML,
// normalização de itens, deduplicação por guid/link normalizado,
// mescla ordenada por data (o "rio único"), filtro por palavra-chave
// e estatísticas por fonte. Nenhuma rede aqui: buscar URL externa é
// decisão explícita do usuário na CLI (--url), nunca da demo/testes.

export type FormatoFeed = "rss" | "atom" | "jsonfeed" | "opml";

export interface ItemFeed {
  titulo: string;
  link: string;
  data: string | null; // ISO 8601 ou null quando o feed não informa
  fonte: string;
  guid: string;
  resumo: string;
}

export interface FeedParseado {
  formato: FormatoFeed;
  titulo: string;
  itens: ItemFeed[];
}

export interface Assinatura {
  nome: string;
  xmlUrl: string;
  htmlUrl: string;
}

export interface EstatisticaFonte {
  fonte: string;
  itens: number;
  maisRecente: string | null;
}

export interface RioUnico {
  itens: ItemFeed[];
  totalBruto: number;
  duplicatasRemovidas: number;
  fontes: EstatisticaFonte[];
}

export class ErroFeed extends Error {}

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (todo, corpo: string) => {
    if (corpo.startsWith("#x") || corpo.startsWith("#X")) {
      const n = parseInt(corpo.slice(2), 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : todo;
    }
    if (corpo.startsWith("#")) {
      const n = parseInt(corpo.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : todo;
    }
    return ENTIDADES[corpo] ?? todo;
  });
}

export function limparTexto(bruto: string): string {
  const semCdata = bruto.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  // Decodifica antes de tirar tags: descrições RSS costumam trazer HTML
  // escapado (&lt;b&gt;), que deve sumir como marcação, não virar texto.
  const semTags = decodificarEntidades(semCdata).replace(/<[^>]*>/g, " ");
  return semTags.replace(/\s+/g, " ").trim();
}

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Conteúdo textual da primeira <tag>...</tag> do bloco (com ou sem prefixo de namespace). */
export function textoDaTag(bloco: string, tag: string): string {
  const re = new RegExp(
    `<(?:[a-zA-Z][\\w-]*:)?${escaparRegex(tag)}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-zA-Z][\\w-]*:)?${escaparRegex(tag)}>`,
  );
  const m = bloco.match(re);
  return m ? limparTexto(m[1]) : "";
}

function blocos(texto: string, tag: string): string[] {
  const re = new RegExp(
    `<(?:[a-zA-Z][\\w-]*:)?${escaparRegex(tag)}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-zA-Z][\\w-]*:)?${escaparRegex(tag)}>`,
    "g",
  );
  return [...texto.matchAll(re)].map((m) => m[1]);
}

function atributos(tagBruta: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of tagBruta.matchAll(/([a-zA-Z][\w:-]*)\s*=\s*"([^"]*)"|([a-zA-Z][\w:-]*)\s*=\s*'([^']*)'/g)) {
    attrs[(m[1] ?? m[3]).toLowerCase()] = decodificarEntidades(m[2] ?? m[4] ?? "");
  }
  return attrs;
}

/** Data de feed (RFC 822 ou ISO 8601) → ISO 8601; inválida/ausente → null. */
export function normalizarData(bruta: string): string | null {
  if (!bruta.trim()) return null;
  const ms = Date.parse(bruta.trim());
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * Link normalizado para deduplicação: host minúsculo, sem fragmento,
 * sem parâmetros de rastreio (utm_*, fbclid, gclid) e sem barra final.
 */
export function normalizarLink(bruto: string): string {
  const limpo = bruto.trim();
  if (!limpo) return "";
  try {
    const url = new URL(limpo);
    url.hash = "";
    for (const chave of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(chave) || chave === "fbclid" || chave === "gclid") {
        url.searchParams.delete(chave);
      }
    }
    let caminho = url.pathname;
    if (caminho.length > 1 && caminho.endsWith("/")) caminho = caminho.slice(0, -1);
    const busca = url.searchParams.toString();
    return `${url.protocol}//${url.host.toLowerCase()}${caminho}${busca ? `?${busca}` : ""}`;
  } catch {
    return limpo.replace(/\/$/, "");
  }
}

const PARAMS_SEGREDO = /^(token|key|api[_-]?key|secret|senha|password|auth|access_token)$/i;

/** URL segura para imprimir: senha e parâmetros de credencial viram ••••. */
export function mascararUrl(bruta: string): string {
  try {
    const url = new URL(bruta.trim());
    if (url.password) url.password = "••••";
    if (url.username && url.password) url.username = "••••";
    for (const chave of [...url.searchParams.keys()]) {
      if (PARAMS_SEGREDO.test(chave)) url.searchParams.set(chave, "••••");
    }
    return decodeURIComponent(url.toString());
  } catch {
    return bruta.replace(/([?&](?:token|key|secret|senha|password|auth)=)[^&\s]+/gi, "$1••••");
  }
}

function item(
  parcial: Partial<ItemFeed> & { titulo: string },
  fonte: string,
): ItemFeed {
  const link = normalizarLink(parcial.link ?? "");
  return {
    titulo: parcial.titulo || "(sem título)",
    link,
    data: parcial.data ?? null,
    fonte,
    guid: (parcial.guid ?? "").trim() || link || parcial.titulo,
    resumo: parcial.resumo ?? "",
  };
}

export function parsearRss(xml: string): FeedParseado {
  const canal = blocos(xml, "channel")[0] ?? xml;
  const titulo = textoDaTag(canal.split(/<item[\s>]/)[0], "title") || "Feed RSS";
  const itens = blocos(xml, "item").map((bloco) =>
    item(
      {
        titulo: textoDaTag(bloco, "title"),
        link: textoDaTag(bloco, "link"),
        guid: textoDaTag(bloco, "guid"),
        data: normalizarData(textoDaTag(bloco, "pubDate") || textoDaTag(bloco, "date")),
        resumo: textoDaTag(bloco, "description"),
      },
      titulo,
    ),
  );
  return { formato: "rss", titulo, itens };
}

export function parsearAtom(xml: string): FeedParseado {
  const cabeca = xml.split(/<entry[\s>]/)[0];
  const titulo = textoDaTag(cabeca, "title") || "Feed Atom";
  const itens = blocos(xml, "entry").map((bloco) => {
    let link = "";
    for (const m of bloco.matchAll(/<link\b[^>]*\/?>/g)) {
      const attrs = atributos(m[0]);
      if (!attrs.rel || attrs.rel === "alternate") {
        link = attrs.href ?? "";
        break;
      }
      if (!link) link = attrs.href ?? "";
    }
    return item(
      {
        titulo: textoDaTag(bloco, "title"),
        link,
        guid: textoDaTag(bloco, "id"),
        data: normalizarData(textoDaTag(bloco, "published") || textoDaTag(bloco, "updated")),
        resumo: textoDaTag(bloco, "summary") || textoDaTag(bloco, "content"),
      },
      titulo,
    );
  });
  return { formato: "atom", titulo, itens };
}

export function parsearJsonFeed(texto: string): FeedParseado {
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new ErroFeed("JSON inválido: não é um JSON Feed legível");
  }
  const feed = dados as { title?: unknown; items?: unknown };
  if (!Array.isArray(feed.items)) {
    throw new ErroFeed("JSON sem lista \"items\": não é um JSON Feed");
  }
  const titulo = typeof feed.title === "string" && feed.title ? feed.title : "JSON Feed";
  const itens = (feed.items as Record<string, unknown>[]).map((bruto) =>
    item(
      {
        titulo: typeof bruto.title === "string" ? limparTexto(bruto.title) : "",
        link: typeof bruto.url === "string" ? bruto.url : "",
        guid: typeof bruto.id === "string" ? bruto.id : "",
        data: normalizarData(typeof bruto.date_published === "string" ? bruto.date_published : ""),
        resumo: limparTexto(
          typeof bruto.summary === "string"
            ? bruto.summary
            : typeof bruto.content_text === "string"
              ? bruto.content_text
              : "",
        ),
      },
      titulo,
    ),
  );
  return { formato: "jsonfeed", titulo, itens };
}

export function parsearOpml(xml: string): Assinatura[] {
  const assinaturas: Assinatura[] = [];
  for (const m of xml.matchAll(/<outline\b[^>]*\/?>/g)) {
    const attrs = atributos(m[0]);
    if (!attrs.xmlurl) continue;
    assinaturas.push({
      nome: attrs.title || attrs.text || attrs.xmlurl,
      xmlUrl: attrs.xmlurl,
      htmlUrl: attrs.htmlurl ?? "",
    });
  }
  return assinaturas;
}

export function detectarFormato(conteudo: string): FormatoFeed {
  const inicio = conteudo.trimStart();
  if (inicio.startsWith("{")) return "jsonfeed";
  if (/<opml[\s>]/i.test(inicio)) return "opml";
  if (/<feed[\s>]/i.test(inicio)) return "atom";
  if (/<(rss|channel)[\s>]/i.test(inicio)) return "rss";
  throw new ErroFeed("formato não reconhecido (esperado RSS 2.0, Atom, JSON Feed ou OPML)");
}

/** Parseia qualquer feed suportado; OPML volta como feed sem itens (use parsearOpml). */
export function parsearFeed(conteudo: string): FeedParseado {
  const formato = detectarFormato(conteudo);
  if (formato === "rss") return parsearRss(conteudo);
  if (formato === "atom") return parsearAtom(conteudo);
  if (formato === "jsonfeed") return parsearJsonFeed(conteudo);
  const assinaturas = parsearOpml(conteudo);
  return { formato, titulo: `OPML (${assinaturas.length} assinaturas)`, itens: [] };
}

function compararItens(a: ItemFeed, b: ItemFeed): number {
  if (a.data && b.data && a.data !== b.data) return a.data < b.data ? 1 : -1;
  if (a.data && !b.data) return -1;
  if (!a.data && b.data) return 1;
  return a.titulo.localeCompare(b.titulo, "pt-BR");
}

/**
 * Mescla os afluentes num rio único: deduplica por guid OU link
 * normalizado (a primeira ocorrência vence) e ordena por data desc.
 */
export function mesclar(feeds: FeedParseado[]): RioUnico {
  const vistosGuid = new Set<string>();
  const vistosLink = new Set<string>();
  const itens: ItemFeed[] = [];
  let totalBruto = 0;
  for (const feed of feeds) {
    for (const it of feed.itens) {
      totalBruto += 1;
      const guidVisto = vistosGuid.has(it.guid);
      const linkVisto = it.link !== "" && vistosLink.has(it.link);
      if (guidVisto || linkVisto) continue;
      vistosGuid.add(it.guid);
      if (it.link) vistosLink.add(it.link);
      itens.push(it);
    }
  }
  itens.sort(compararItens);
  return {
    itens,
    totalBruto,
    duplicatasRemovidas: totalBruto - itens.length,
    fontes: estatisticas(itens),
  };
}

export function estatisticas(itens: ItemFeed[]): EstatisticaFonte[] {
  const porFonte = new Map<string, EstatisticaFonte>();
  for (const it of itens) {
    const atual = porFonte.get(it.fonte) ?? { fonte: it.fonte, itens: 0, maisRecente: null };
    atual.itens += 1;
    if (it.data && (!atual.maisRecente || it.data > atual.maisRecente)) {
      atual.maisRecente = it.data;
    }
    porFonte.set(it.fonte, atual);
  }
  return [...porFonte.values()].sort(
    (a, b) => b.itens - a.itens || a.fonte.localeCompare(b.fonte, "pt-BR"),
  );
}

function dobrar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Filtro por palavra-chave em título, resumo e fonte (sem acento/caixa). */
export function filtrar(itens: ItemFeed[], termo: string): ItemFeed[] {
  const busca = dobrar(termo.trim());
  if (!busca) return [...itens];
  return itens.filter((it) =>
    dobrar(`${it.titulo} ${it.resumo} ${it.fonte}`).includes(busca),
  );
}
