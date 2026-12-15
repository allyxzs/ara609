import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { criarServidor } from "../src/servidor.ts";

const servidor = criarServidor();
let base = "";

before(async () => {
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(() => servidor.close());

test("GET / serve a carta hidrográfica", async () => {
  const resp = await fetch(`${base}/`);
  assert.equal(resp.status, 200);
  const html = await resp.text();
  assert.match(html, /carta hidrográfica/i);
  assert.match(html, /Rio único/);
  assert.ok(!html.includes("https://cdn"));
});

test("GET /api/health", async () => {
  const resp = await fetch(`${base}/api/health`);
  assert.equal(resp.status, 200);
  const dados = (await resp.json()) as { ok: boolean; servico: string; porta: number };
  assert.equal(dados.ok, true);
  assert.equal(dados.servico, "ara609");
  assert.equal(dados.porta, 6090);
});

test("GET /api/demo traz o rio único mesclado", async () => {
  const dados = (await (await fetch(`${base}/api/demo`)).json()) as {
    totalBruto: number;
    duplicatasRemovidas: number;
    itens: { titulo: string }[];
    fontes: unknown[];
  };
  assert.equal(dados.totalBruto, 10);
  assert.equal(dados.duplicatasRemovidas, 1);
  assert.equal(dados.itens.length, 9);
  assert.equal(dados.fontes.length, 3);
});

test("GET /api/fontes mascara o token da assinatura", async () => {
  const texto = await (await fetch(`${base}/api/fontes`)).text();
  assert.ok(!texto.includes("valor-de-exemplo"));
  const dados = JSON.parse(texto) as { assinaturas: unknown[] };
  assert.equal(dados.assinaturas.length, 3);
});

test("POST /api/filtrar filtra por palavra sem acento", async () => {
  const resp = await fetch(`${base}/api/filtrar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ termo: "chuva" }),
  });
  assert.equal(resp.status, 200);
  const dados = (await resp.json()) as { total: number; itens: { titulo: string }[] };
  assert.equal(dados.total, 2);
  assert.match(dados.itens[0].titulo, /Nível do rio/);
});

test("rota desconhecida responde 404 JSON", async () => {
  const resp = await fetch(`${base}/nada`);
  assert.equal(resp.status, 404);
  const dados = (await resp.json()) as { ok: boolean };
  assert.equal(dados.ok, false);
});
