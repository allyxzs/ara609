// grafico.ts — assets/grafico.svg gerado pelo próprio código.
// Mapa hidrográfico esquemático: cada afluente é um traço sinuoso cuja
// espessura é a vazão (itens no rio único), convergindo para o rio
// principal. Determinístico byte a byte a partir da demo offline.

import { executarDemo } from "./demo.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function gerarGrafico(): string {
  const { rio } = executarDemo();
  const largura = 820;
  const altura = 460;
  const cores = ["#1d6f8e", "#2a9d8f", "#457b9d", "#6a8eae"];
  const topo = 122;
  const passo = 72;
  const fozX = 560;
  const fozY = 250;

  const afluentes = rio.fontes.map((fonte, i) => {
    const y = topo + i * passo;
    const espessura = 3 + fonte.itens * 2.4;
    const cor = cores[i % cores.length];
    const caminho =
      `M 60 ${y} C 200 ${y - 26}, 300 ${y + 30}, 420 ${(y + fozY) / 2} ` +
      `S 520 ${fozY - 8}, ${fozX} ${fozY}`;
    return [
      `  <path d="${caminho}" fill="none" stroke="${cor}" stroke-width="${espessura.toFixed(1)}" stroke-linecap="round" opacity="0.85"/>`,
      `  <circle cx="60" cy="${y}" r="6" fill="${cor}"/>`,
      `  <text x="60" y="${y - 16}" font-family="Georgia, serif" font-size="16" fill="#173a4d">${esc(fonte.fonte)}</text>`,
      `  <text x="60" y="${y + 24}" font-family="ui-monospace, monospace" font-size="12" fill="#5a7182">${fonte.itens} itens no rio único</text>`,
    ].join("\n");
  });

  const marcos = rio.itens.map((it, i) => {
    const t = rio.itens.length <= 1 ? 0 : i / (rio.itens.length - 1);
    const x = fozX + 18 + t * 150;
    const y = fozY + 26 + t * 150;
    return `  <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#e9c46a" stroke="#173a4d" stroke-width="1.4"><title>${esc(it.titulo)}</title></circle>`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Mapa hidrográfico do ARA 609">`,
    `  <rect width="${largura}" height="${altura}" fill="#f3ecd9"/>`,
    `  <g stroke="#d8cdb0" stroke-width="1">`,
    ...Array.from({ length: 16 }, (_, i) => `    <line x1="${i * 54}" y1="0" x2="${i * 54}" y2="${altura}"/>`),
    ...Array.from({ length: 9 }, (_, i) => `    <line x1="0" y1="${i * 54}" x2="${largura}" y2="${i * 54}"/>`),
    `  </g>`,
    `  <text x="40" y="46" font-family="Georgia, serif" font-size="25" fill="#173a4d">Bacia do ARA 609 — afluentes virando um rio</text>`,
    `  <text x="40" y="68" font-family="ui-monospace, monospace" font-size="13" fill="#5a7182">${rio.totalBruto} itens brutos · ${rio.duplicatasRemovidas} duplicata removida · rio único com ${rio.itens.length} itens</text>`,
    ...afluentes,
    `  <path d="M ${fozX} ${fozY} C 610 300, 660 340, 740 428" fill="none" stroke="#14455e" stroke-width="15" stroke-linecap="round"/>`,
    `  <path d="M ${fozX} ${fozY} C 610 300, 660 340, 740 428" fill="none" stroke="#7fc4d8" stroke-width="4" stroke-linecap="round" stroke-dasharray="10 14"/>`,
    ...marcos,
    `  <text x="600" y="238" font-family="Georgia, serif" font-style="italic" font-size="17" fill="#14455e">rio único</text>`,
    `  <g font-family="ui-monospace, monospace" font-size="11" fill="#5a7182">`,
    `    <text x="40" y="436">escala: espessura do traço = vazão do afluente · boias amarelas = itens do rio</text>`,
    `  </g>`,
    `</svg>`,
    ``,
  ].join("\n");
}
