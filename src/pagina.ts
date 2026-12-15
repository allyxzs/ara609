// pagina.ts — UI-objeto do ARA 609: uma carta hidrográfica.
// Os afluentes (fontes) nascem à esquerda como córregos sinuosos
// clicáveis e deságuam no rio único à direita, onde os itens mesclados
// descem como boias datadas. Papel quadriculado, curvas de nível,
// rosa dos ventos, escala e cartouche de legenda — sem CDN, sem fonte
// externa, sem esqueleto genérico de header+cards.

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 609 · Coletor de Feeds — carta hidrográfica</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; color: #173a4d;
    font-family: Georgia, "Times New Roman", serif;
    background:
      repeating-linear-gradient(0deg, transparent 0 53px, rgba(120,105,70,.18) 53px 54px),
      repeating-linear-gradient(90deg, transparent 0 53px, rgba(120,105,70,.18) 53px 54px),
      radial-gradient(ellipse 520px 300px at 18% 22%, transparent 58%, rgba(122,143,110,.28) 59%, transparent 60%),
      radial-gradient(ellipse 700px 420px at 85% 80%, transparent 62%, rgba(122,143,110,.22) 63%, transparent 64%),
      linear-gradient(160deg, #f6efdb, #eee2c4 55%, #e7d9b4);
  }
  .carta { position: relative; max-width: 1180px; margin: 0 auto; padding: 26px 30px 34px; }
  .coordenadas { font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: .14em; color: #7a6a45; display: flex; justify-content: space-between; }
  .bacia { display: grid; grid-template-columns: 350px 1fr; gap: 8px; margin-top: 10px; }
  @media (max-width: 820px) { .bacia { grid-template-columns: 1fr; } }

  /* --- afluentes --- */
  .afluentes { position: relative; padding: 18px 6px 0 4px; }
  .afluentes h2 { font-size: 13px; letter-spacing: .28em; text-transform: uppercase; color: #6b7f5e; margin: 0 0 4px 8px; font-weight: normal; }
  .afluente {
    display: block; width: 100%; text-align: left; background: none; border: 0;
    cursor: pointer; padding: 10px 4px 2px; color: inherit; font: inherit;
  }
  .afluente .nome { font-size: 19px; font-style: italic; }
  .afluente .vazao { font-family: ui-monospace, monospace; font-size: 11.5px; color: #5a7182; margin-left: 8px; }
  .afluente svg { display: block; width: 100%; height: 30px; }
  .afluente path { fill: none; stroke-linecap: round; opacity: .8; }
  .afluente:hover .nome, .afluente.ativo .nome { color: #0d4d6b; text-decoration: underline wavy #2a9d8f 1.5px; text-underline-offset: 5px; }
  .afluente.ativo path { opacity: 1; }
  .nascente { font-size: 12px; color: #7a6a45; font-style: italic; margin: 14px 0 0 8px; }

  /* comporta / filtro */
  .comporta { margin: 26px 10px 0 8px; border-top: 2px dashed #8a7a52; padding-top: 14px; }
  .comporta label { font-size: 12px; letter-spacing: .22em; text-transform: uppercase; color: #6b7f5e; }
  .comporta .linha { display: flex; gap: 8px; margin-top: 8px; }
  .comporta input {
    flex: 1; min-width: 0; font: inherit; font-size: 16px; color: #173a4d;
    background: rgba(255,252,240,.75); border: 1.5px solid #8a7a52; border-radius: 3px;
    padding: 8px 10px; outline: none;
  }
  .comporta input:focus { border-color: #1d6f8e; box-shadow: 0 0 0 3px rgba(42,157,143,.25); }
  .comporta button {
    font: inherit; font-size: 15px; cursor: pointer; color: #f6efdb;
    background: #14455e; border: 1.5px solid #0d3045; border-radius: 3px; padding: 8px 16px;
  }
  .comporta button:hover { background: #1d6f8e; }
  .comporta .dica { font-size: 12.5px; font-style: italic; color: #7a6a45; margin-top: 8px; }

  /* --- rio único --- */
  .rio { position: relative; padding: 6px 0 0 46px; }
  .rio::before {
    content: ""; position: absolute; left: 14px; top: 0; bottom: 0; width: 22px;
    background:
      repeating-linear-gradient(178deg, rgba(127,196,216,.55) 0 10px, transparent 10px 24px),
      linear-gradient(90deg, #14455e, #1d6f8e 55%, #14455e);
    border-radius: 11px; opacity: .92;
  }
  .rio h2 { font-size: 13px; letter-spacing: .28em; text-transform: uppercase; color: #14455e; margin: 12px 0 2px; font-weight: normal; }
  .rio .placar { font-family: ui-monospace, monospace; font-size: 12px; color: #5a7182; margin-bottom: 10px; }
  .boia { position: relative; padding: 11px 6px 11px 18px; border-bottom: 1px dotted rgba(122,106,69,.5); }
  .boia::before {
    content: ""; position: absolute; left: -41px; top: 18px; width: 13px; height: 13px;
    border-radius: 50%; background: #e9c46a; border: 2px solid #173a4d;
  }
  .boia .quando { font-family: ui-monospace, monospace; font-size: 11.5px; color: #8a6d2f; letter-spacing: .06em; }
  .boia .titulo { font-size: 18.5px; line-height: 1.25; margin: 2px 0; }
  .boia .titulo a { color: #173a4d; text-decoration: none; }
  .boia .titulo a:hover { color: #0d4d6b; text-decoration: underline wavy #2a9d8f 1.5px; text-underline-offset: 4px; }
  .boia .resumo { font-size: 14.5px; color: #42586a; margin: 2px 0; max-width: 62ch; }
  .boia .fonte { font-style: italic; font-size: 13px; color: #2a7d8f; }
  .vazio { font-style: italic; color: #7a6a45; padding: 18px 0; }

  /* cartouche + rosa dos ventos + escala */
  .rodape { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-end; margin-top: 30px; }
  .cartouche {
    border: 2.5px double #173a4d; background: rgba(255,252,240,.65);
    padding: 14px 20px 12px; max-width: 520px;
  }
  .cartouche .numero { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: .3em; color: #8a6d2f; }
  .cartouche h1 { margin: 2px 0 2px; font-size: 30px; font-weight: normal; }
  .cartouche p { margin: 0; font-style: italic; color: #42586a; font-size: 15px; }
  .escala { font-family: ui-monospace, monospace; font-size: 11px; color: #5a7182; }
  .escala .barra { display: flex; border: 1.5px solid #173a4d; height: 8px; width: 216px; margin-bottom: 4px; }
  .escala .barra span { flex: 1; }
  .escala .barra span:nth-child(odd) { background: #173a4d; }
  .rosa { position: absolute; top: 44px; right: 34px; width: 74px; height: 74px; opacity: .85; }
  @media (max-width: 820px) { .rosa { display: none; } }
</style>
</head>
<body>
<div class="carta">
  <div class="coordenadas"><span>23°33′S · 46°38′W</span><span>CARTA HIDROGRÁFICA Nº 609</span><span>LEVANTAMENTO LOCAL</span></div>
  <svg class="rosa" viewBox="0 0 100 100" aria-hidden="true">
    <g fill="none" stroke="#173a4d" stroke-width="1.4">
      <circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="34"/>
      <path d="M50 4 L57 50 L50 96 L43 50 Z" fill="#173a4d"/>
      <path d="M4 50 L50 43 L96 50 L50 57 Z" fill="#b09a63"/>
    </g>
    <text x="50" y="20" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#173a4d">N</text>
  </svg>

  <div class="bacia">
    <section class="afluentes" aria-label="Fontes">
      <h2>Nascentes · afluentes</h2>
      <div id="fontes"></div>
      <p class="nascente">Toque num afluente para ver só a água dele; toque de novo para o rio inteiro.</p>
      <form class="comporta" id="comporta">
        <label for="termo">Comporta · filtrar por palavra</label>
        <div class="linha">
          <input id="termo" type="search" placeholder="ex.: rio, chuva, mapa…" autocomplete="off">
          <button type="submit">Abrir</button>
        </div>
        <p class="dica" id="dica">A comporta chama POST /api/filtrar nesta máquina.</p>
      </form>
    </section>

    <section class="rio" aria-label="Rio único">
      <h2>Rio único · itens mesclados</h2>
      <div class="placar" id="placar">medindo a vazão…</div>
      <div id="itens"></div>
    </section>
  </div>

  <div class="rodape">
    <div class="cartouche">
      <div class="numero">ARA 609 · AUTOMAÇÃO &amp; INTEGRAÇÕES</div>
      <h1>Coletor de Feeds</h1>
      <p>Todos os afluentes, um rio só. RSS, Atom e JSON Feed mesclados e deduplicados nesta máquina — nada sai daqui.</p>
    </div>
    <div class="escala">
      <div class="barra"><span></span><span></span><span></span><span></span><span></span><span></span></div>
      0&nbsp;&nbsp;&nbsp;&nbsp;1&nbsp;&nbsp;&nbsp;&nbsp;2&nbsp;&nbsp;&nbsp;&nbsp;3 itens por trecho
    </div>
  </div>
</div>

<script>
"use strict";
const cores = ["#1d6f8e", "#2a9d8f", "#457b9d", "#6a8eae"];
let fonteAtiva = null;
let placarBase = "";

function quando(iso) {
  if (!iso) return "sem data";
  const d = new Date(Date.parse(iso) - 3 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes());
}

function desenharItens(itens, rotulo) {
  const caixa = document.getElementById("itens");
  caixa.textContent = "";
  document.getElementById("placar").textContent = rotulo;
  if (!itens.length) {
    const p = document.createElement("p");
    p.className = "vazio";
    p.textContent = "Leito seco: nenhum item passou por esta comporta.";
    caixa.appendChild(p);
    return;
  }
  for (const it of itens) {
    const div = document.createElement("article");
    div.className = "boia";
    const q = document.createElement("div");
    q.className = "quando";
    q.textContent = quando(it.data) + " · " + it.guid;
    const t = document.createElement("div");
    t.className = "titulo";
    const a = document.createElement("a");
    a.href = it.link || "#";
    a.textContent = it.titulo;
    t.appendChild(a);
    const r = document.createElement("p");
    r.className = "resumo";
    r.textContent = it.resumo || "";
    const f = document.createElement("div");
    f.className = "fonte";
    f.textContent = "via " + it.fonte;
    div.append(q, t, r, f);
    caixa.appendChild(div);
  }
}

async function carregar() {
  const resp = await fetch("/api/demo");
  const dados = await resp.json();
  placarBase = dados.totalBruto + " itens brutos · " + dados.duplicatasRemovidas +
    " duplicata removida · rio único com " + dados.itens.length + " itens";
  const caixa = document.getElementById("fontes");
  caixa.textContent = "";
  dados.fontes.forEach((fonte, i) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "afluente";
    const nome = document.createElement("span");
    nome.className = "nome";
    nome.textContent = fonte.fonte;
    const vazao = document.createElement("span");
    vazao.className = "vazao";
    vazao.textContent = fonte.itens + " itens";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 330 30");
    svg.setAttribute("preserveAspectRatio", "none");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const y = 8 + (i % 3) * 5;
    path.setAttribute("d", "M2 " + y + " C 80 " + (y + 16) + ", 150 " + (y - 6) + ", 230 " + (y + 12) + " S 320 22, 330 24");
    path.setAttribute("stroke", cores[i % cores.length]);
    path.setAttribute("stroke-width", String(2.5 + fonte.itens * 1.6));
    svg.appendChild(path);
    botao.append(nome, vazao, svg);
    botao.addEventListener("click", () => {
      if (fonteAtiva === fonte.fonte) {
        fonteAtiva = null;
        botao.classList.remove("ativo");
        desenharItens(dados.itens, placarBase);
      } else {
        fonteAtiva = fonte.fonte;
        document.querySelectorAll(".afluente").forEach((b) => b.classList.remove("ativo"));
        botao.classList.add("ativo");
        const itens = dados.itens.filter((it) => it.fonte === fonte.fonte);
        desenharItens(itens, "só o afluente " + fonte.fonte + " · " + itens.length + " itens");
      }
    });
    caixa.appendChild(botao);
  });
  desenharItens(dados.itens, placarBase);
}

document.getElementById("comporta").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const termo = document.getElementById("termo").value.trim();
  const resp = await fetch("/api/filtrar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ termo }),
  });
  const dados = await resp.json();
  fonteAtiva = null;
  document.querySelectorAll(".afluente").forEach((b) => b.classList.remove("ativo"));
  desenharItens(dados.itens, termo
    ? "comporta \\u201C" + termo + "\\u201D · " + dados.itens.length + " itens"
    : placarBase);
});

carregar().catch(() => {
  document.getElementById("placar").textContent = "não consegui medir a vazão (API local fora do ar)";
});
</script>
</body>
</html>
`;
}
