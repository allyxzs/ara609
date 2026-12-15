import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { demoJson, executarDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara609");

function cli(...args: string[]): string {
  return execFileSync(BIN, args, { cwd: RAIZ, encoding: "utf8" });
}

test("demo offline: 10 brutos, 1 duplicata, rio único com 9", () => {
  const demo = executarDemo();
  assert.equal(demo.rio.totalBruto, 10);
  assert.equal(demo.rio.duplicatasRemovidas, 1);
  assert.equal(demo.rio.itens.length, 9);
  assert.equal(demo.rio.fontes.length, 3);
  assert.deepEqual(
    demo.rio.fontes.map((f) => [f.fonte, f.itens]),
    [["Diário do Vale", 4], ["Boletim da Bacia", 3], ["Observatório do Rio", 2]],
  );
  assert.equal(demo.rio.itens[0].titulo, "Nível do rio sobe 40 cm na ponte velha");
  assert.equal(demo.rio.itens[8].titulo, "Calendário de cheias atualizado");
  assert.equal(demo.assinaturas.length, 3);
  assert.equal(demo.filtrados, 2); // filtro "chuva"
});

test("relatório da demo traz placar e mascara o token do OPML", () => {
  const texto = relatorioDemo(executarDemo());
  assert.match(texto, /rio único: 9 itens/);
  assert.match(texto, /Filtro "chuva": 2 de 9 itens/);
  assert.ok(!texto.includes("valor-de-exemplo"));
  const json = demoJson(executarDemo()) as { assinaturas: { xmlUrl: string }[] };
  assert.ok(!JSON.stringify(json).includes("valor-de-exemplo"));
});

test("grafico é SVG determinístico com os valores da demo", () => {
  const a = gerarGrafico();
  assert.equal(a, gerarGrafico());
  assert.match(a, /^<svg /);
  assert.match(a, /10 itens brutos/);
  assert.match(a, /Diário do Vale/);
});

test("CLI --version, --help e demo", () => {
  assert.match(cli("--version"), /ara609 1\.0\.0/);
  assert.match(cli("--help"), /Coletor de Feeds/);
  assert.match(cli("demo"), /duplicatas removidas: 1/);
  const json = JSON.parse(cli("demo", "--json")) as { itens: unknown[] };
  assert.equal(json.itens.length, 9);
});

test("CLI coletar/filtrar/fontes sobre os arquivos de exemplo", () => {
  assert.match(cli("coletar"), /rio único: 9 itens/);
  assert.match(
    cli("coletar", "exemplo/diario-do-vale.rss"),
    /rio único: 4 itens/,
  );
  assert.match(cli("filtrar", "chuva"), /Filtro "chuva": 2 de 9/);
  const fontes = cli("fontes");
  assert.match(fontes, /3 assinaturas/);
  assert.ok(!fontes.includes("valor-de-exemplo"));
});

test("CLI grafico imprime o mesmo SVG do núcleo", () => {
  assert.equal(cli("grafico"), gerarGrafico());
});

test("CLI rejeita comando desconhecido e arquivo ausente", () => {
  assert.throws(() => cli("explodir"), /Command failed/);
  assert.throws(() => cli("coletar", "exemplo/nao-existe.rss"), /Command failed/);
});
