import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectarFormato,
  filtrar,
  limparTexto,
  mascararUrl,
  mesclar,
  normalizarData,
  normalizarLink,
  parsearAtom,
  parsearFeed,
  parsearJsonFeed,
  parsearOpml,
  parsearRss,
} from "../src/feeds.ts";

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel>
<title>Diário &amp; Vale</title><link>https://exemplo.invalid/</link>
<item><title><![CDATA[Chuva <forte>]]></title>
<link>https://EXEMPLO.invalid/a/?utm_source=x&amp;b=1#topo</link>
<guid>g1</guid><pubDate>Tue, 15 Dec 2026 06:30:00 -0300</pubDate>
<description>Resumo &lt;b&gt;limpo&lt;/b&gt;</description></item>
<item><title>Sem data</title><link>https://exemplo.invalid/b</link></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<title>Obs</title><updated>2026-12-15T06:40:00-03:00</updated>
<entry><title>Sensor</title><link rel="self" href="https://exemplo.invalid/self"/>
<link rel="alternate" href="https://exemplo.invalid/sensor"/>
<id>obs-1</id><published>2026-12-15T05:50:00-03:00</published>
<summary>Vazão do rio</summary></entry></feed>`;

test("parser RSS: título, CDATA, entidades, guid e data RFC 822", () => {
  const feed = parsearRss(RSS);
  assert.equal(feed.formato, "rss");
  assert.equal(feed.titulo, "Diário & Vale");
  assert.equal(feed.itens.length, 2);
  assert.equal(feed.itens[0].titulo, "Chuva");
  assert.equal(feed.itens[0].guid, "g1");
  assert.equal(feed.itens[0].data, "2026-12-15T09:30:00.000Z");
  assert.equal(feed.itens[0].resumo, "Resumo limpo");
  assert.equal(feed.itens[1].data, null);
  assert.equal(feed.itens[1].guid, "https://exemplo.invalid/b");
});

test("parser Atom: link alternate vence o self, id vira guid", () => {
  const feed = parsearAtom(ATOM);
  assert.equal(feed.titulo, "Obs");
  assert.equal(feed.itens[0].link, "https://exemplo.invalid/sensor");
  assert.equal(feed.itens[0].guid, "obs-1");
  assert.equal(feed.itens[0].data, "2026-12-15T08:50:00.000Z");
});

test("parser JSON Feed e erros de formato", () => {
  const feed = parsearJsonFeed(JSON.stringify({
    version: "https://jsonfeed.org/version/1.1",
    title: "Boletim",
    items: [{ id: "1", url: "https://exemplo.invalid/x", title: "Oi", content_text: "Texto", date_published: "2026-12-15T06:05:00-03:00" }],
  }));
  assert.equal(feed.itens[0].fonte, "Boletim");
  assert.equal(feed.itens[0].resumo, "Texto");
  assert.throws(() => parsearJsonFeed("{quebrado"), /JSON inválido/);
  assert.throws(() => parsearJsonFeed('{"title":"x"}'), /items/);
  assert.throws(() => parsearFeed("texto solto"), /não reconhecido/);
});

test("detectarFormato reconhece os quatro formatos", () => {
  assert.equal(detectarFormato(RSS), "rss");
  assert.equal(detectarFormato(ATOM), "atom");
  assert.equal(detectarFormato(' {"items":[]}'), "jsonfeed");
  assert.equal(detectarFormato("<opml version='2.0'></opml>"), "opml");
});

test("parser OPML: só outlines com xmlUrl viram assinatura", () => {
  const assinaturas = parsearOpml(`<opml><body>
    <outline text="Pasta"><outline text="A" title="Feed A" xmlUrl="https://exemplo.invalid/a.xml" htmlUrl="https://exemplo.invalid/a"/></outline>
    <outline text="B" xmlUrl="https://exemplo.invalid/b.xml"/>
  </body></opml>`);
  assert.equal(assinaturas.length, 2);
  assert.equal(assinaturas[0].nome, "Feed A");
  assert.equal(assinaturas[1].htmlUrl, "");
});

test("normalizarLink tira rastreio, fragmento e barra final", () => {
  assert.equal(
    normalizarLink("https://EXEMPLO.invalid/a/?utm_source=x&b=1#topo"),
    "https://exemplo.invalid/a?b=1",
  );
  assert.equal(normalizarLink(""), "");
  assert.equal(normalizarLink("caminho/relativo/"), "caminho/relativo");
});

test("normalizarData aceita RFC 822 e ISO, rejeita lixo", () => {
  assert.equal(normalizarData("Tue, 15 Dec 2026 06:30:00 -0300"), "2026-12-15T09:30:00.000Z");
  assert.equal(normalizarData("2026-12-15T06:30:00-03:00"), "2026-12-15T09:30:00.000Z");
  assert.equal(normalizarData("ontem de manhã"), null);
  assert.equal(normalizarData(""), null);
});

test("mascararUrl esconde token, senha e api_key", () => {
  const mascarada = mascararUrl("https://exemplo.invalid/feed?token=segredo123&x=1");
  assert.ok(!mascarada.includes("segredo123"));
  assert.ok(mascarada.includes("x=1"));
  assert.ok(!mascararUrl("https://user:senha123@exemplo.invalid/f").includes("senha123"));
  assert.ok(!mascararUrl("https://exemplo.invalid/f?api_key=abc").includes("abc"));
});

test("limparTexto remove tags/CDATA e colapsa espaços", () => {
  assert.equal(limparTexto("<![CDATA[ a  <b>b</b>\n c ]]>"), "a b c");
  assert.equal(limparTexto("caf&#233; &amp; pão"), "café & pão");
});

test("mesclar deduplica por guid e por link, ordena por data desc", () => {
  const rss = parsearFeed(RSS);
  const atom = parsearFeed(`<feed><title>Obs</title>
    <entry><title>Mesma notícia</title><link href="https://exemplo.invalid/a?b=1"/>
    <id>outro-guid</id><published>2026-12-15T06:30:00-03:00</published></entry>
    <entry><title>Mais nova</title><link href="https://exemplo.invalid/nova"/>
    <id>n1</id><published>2026-12-15T07:00:00-03:00</published></entry></feed>`);
  const rio = mesclar([rss, atom]);
  assert.equal(rio.totalBruto, 4);
  assert.equal(rio.duplicatasRemovidas, 1); // mesmo link normalizado
  assert.equal(rio.itens.length, 3);
  assert.equal(rio.itens[0].titulo, "Mais nova");
  assert.equal(rio.itens[2].titulo, "Sem data"); // sem data vai para o fim
  assert.deepEqual(
    rio.fontes.map((f) => [f.fonte, f.itens]),
    [["Diário & Vale", 2], ["Obs", 1]],
  );
});

test("filtrar ignora acento e caixa, busca em título/resumo/fonte", () => {
  const rio = mesclar([parsearFeed(RSS), parsearFeed(ATOM)]);
  assert.equal(filtrar(rio.itens, "CHUVA").length, 1);
  assert.equal(filtrar(rio.itens, "vazao").length, 1);
  assert.equal(filtrar(rio.itens, "diario").length, 2);
  assert.equal(filtrar(rio.itens, "").length, rio.itens.length);
  assert.equal(filtrar(rio.itens, "inexistente").length, 0);
});
