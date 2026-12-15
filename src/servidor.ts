// servidor.ts — HTTP local do ARA 609, só em 127.0.0.1:6090.
// Serve a carta hidrográfica e a API JSON sobre a demo offline.
// Nenhuma requisição sai desta máquina.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { demoJson, executarDemo } from "./demo.ts";
import { filtrar, mascararUrl } from "./feeds.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 6090;
const LIMITE_CORPO = 64 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
  });
  res.end(corpo);
}

async function lerJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const pedacos: Buffer[] = [];
  let total = 0;
  for await (const pedaco of req) {
    const buffer = pedaco as Buffer;
    total += buffer.length;
    if (total > LIMITE_CORPO) throw new Error("corpo da requisição grande demais");
    pedacos.push(buffer);
  }
  const texto = Buffer.concat(pedacos).toString("utf8").trim();
  if (!texto) return {};
  const dados: unknown = JSON.parse(texto);
  if (typeof dados !== "object" || dados === null || Array.isArray(dados)) {
    throw new Error("corpo JSON deve ser um objeto");
  }
  return dados as Record<string, unknown>;
}

export function criarServidor(): Server {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/") {
        const corpo = paginaHtml();
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(corpo),
          "cache-control": "no-store",
        });
        res.end(corpo);
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/health") {
        responderJson(res, 200, { ok: true, servico: "ara609", porta: PORTA_PADRAO });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/demo") {
        responderJson(res, 200, demoJson(executarDemo()));
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/fontes") {
        const demo = executarDemo();
        responderJson(res, 200, {
          ok: true,
          fontes: demo.rio.fontes,
          assinaturas: demo.assinaturas.map((a) => ({
            nome: a.nome,
            xmlUrl: mascararUrl(a.xmlUrl),
            htmlUrl: a.htmlUrl,
          })),
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/filtrar") {
        const corpo = await lerJson(req);
        const termo = typeof corpo.termo === "string" ? corpo.termo : "";
        const demo = executarDemo();
        const itens = filtrar(demo.rio.itens, termo);
        responderJson(res, 200, { ok: true, termo, total: itens.length, itens });
        return;
      }
      responderJson(res, 404, { ok: false, erro: "rota não encontrada" });
    } catch (erro) {
      responderJson(res, 400, {
        ok: false,
        erro: erro instanceof Error ? erro.message : "erro inesperado",
      });
    }
  });
}

export function servir(porta: number = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 609 · Coletor de Feeds em http://127.0.0.1:${porta}/ (Ctrl+C para parar)`);
  });
  return servidor;
}
