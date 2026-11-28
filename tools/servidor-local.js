#!/usr/bin/env node
/* =========================================================
   SERVIDOR LOCAL — o site no computador, funcionando como na Vercel

   Uso (na pasta do site):
     node tools/servidor-local.js          → abre em http://localhost:8080
     node tools/servidor-local.js 3000     → usa outra porta

   Além de entregar as páginas, ele faz no computador o que a Vercel faz
   no site publicado:
     /api/videos      roda api/videos.js (a lista dos vídeos deste momento)
                      e guarda a resposta pelo tempo que o programa pedir
     /_vercel/image   entrega as capas dos vídeos novos, seguindo as regras
                      de vercel.json. Aqui a imagem vem no tamanho original;
                      na Vercel ela é reduzida e convertida.

   É só para ver e testar o site: não serve para publicar.
   Não precisa instalar nada além do Node.js (versão 18 ou mais nova).
   ========================================================= */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");            // pasta do site (a que contém a pasta tools)
const PORTA = parseInt(process.argv[2] || process.env.PORT || "8080", 10);
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".pdf": "application/pdf",
};

const guardado = new Map();      // endereço → { ate, status, cabecalhos, corpo }: faz o papel da memória da Vercel
const emAndamento = new Map();   // endereço → pedido que ainda não terminou (para não repetir a mesma consulta)

function enviar(req, res, status, cabecalhos, corpo) {
  res.writeHead(status, cabecalhos);
  res.end(req.method === "HEAD" ? undefined : corpo);
}
function texto(req, res, status, mensagem) {
  enviar(req, res, status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, mensagem + "\n");
}

/* Faz um pedido uma vez só, mesmo que várias páginas peçam ao mesmo tempo, e reaproveita a resposta enquanto ela valer. */
async function comMemoria(chave, produzir) {
  const pronto = guardado.get(chave);
  if (pronto && pronto.ate > Date.now()) return Object.assign({ origem: "memoria" }, pronto);
  if (!emAndamento.has(chave)) {
    emAndamento.set(chave, produzir().then((r) => {
      if (r.valePor > 0) guardado.set(chave, Object.assign({ ate: Date.now() + r.valePor * 1000 }, r));
      else guardado.delete(chave);
      return r;
    }).finally(() => emAndamento.delete(chave)));
  }
  return Object.assign({ origem: "consulta" }, await emAndamento.get(chave));
}

// ───────────────────────── /api/… : os programas da pasta api/ ─────────────────────────
function rodarFuncao(arquivo, req) {
  return new Promise((resolve) => {
    const cabecalhos = {};
    const falsa = {
      statusCode: 200,
      setHeader(nome, valor) { cabecalhos[String(nome).toLowerCase()] = String(valor); },
      getHeader(nome) { return cabecalhos[String(nome).toLowerCase()]; },
      end(corpo) {
        const validade = /(?:^|,)\s*s-maxage=(\d+)/.exec(cabecalhos["cache-control"] || "");
        resolve({ status: this.statusCode, cabecalhos, corpo: corpo == null ? "" : corpo, valePor: this.statusCode === 200 && validade ? parseInt(validade[1], 10) : 0 });
      },
    };
    try {
      delete require.cache[require.resolve(arquivo)];        // sempre a versão mais recente do arquivo
      Promise.resolve(require(arquivo)({ method: "GET", url: req.url, headers: req.headers }, falsa)).catch(falhou);
    } catch (erro) { falhou(erro); }
    function falhou(erro) {
      console.error("✗ " + path.relative(RAIZ, arquivo) + ": " + ((erro && erro.stack) || erro));
      resolve({ status: 500, cabecalhos: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, corpo: "O programa " + path.basename(arquivo) + " parou com erro (veja a janela do servidor).\n", valePor: 0 });
    }
  });
}

async function api(req, res, nome, endereco) {
  const arquivo = path.join(RAIZ, "api", nome + ".js");
  if (!fs.existsSync(arquivo)) return texto(req, res, 404, "Não existe api/" + nome + ".js");
  if (req.method !== "GET" && req.method !== "HEAD") return texto(req, res, 405, "Só GET");
  /* a resposta guardada só vale para a mesma versão do programa: se o arquivo foi alterado, roda de novo */
  const r = await comMemoria(endereco + " " + fs.statSync(arquivo).mtimeMs, () => rodarFuncao(arquivo, req));
  const cabecalhos = Object.assign({}, r.cabecalhos, { "x-servidor-local": r.origem });
  /* como a Vercel: o navegador não recebe as instruções que são só para a hospedagem */
  if (cabecalhos["cache-control"]) cabecalhos["cache-control"] = cabecalhos["cache-control"].split(",").map((p) => p.trim()).filter((p) => !/^(s-maxage|stale-while-revalidate|stale-if-error)=/.test(p)).join(", ");
  enviar(req, res, r.status, cabecalhos, r.corpo);
}

// ───────────────────────── /_vercel/image : as capas dos vídeos novos ─────────────────────────
function regrasDeImagem() {
  try { return JSON.parse(fs.readFileSync(path.join(RAIZ, "vercel.json"), "utf8")).images || null; } catch (erro) { return null; }
}
function enderecoPermitido(regras, destino) {
  if ((regras.domains || []).includes(destino.hostname)) return true;
  return (regras.remotePatterns || []).some((p) =>
    (!p.protocol || p.protocol + ":" === destino.protocol) && new RegExp(p.hostname).test(destino.hostname) &&
    (!p.pathname || new RegExp(p.pathname).test(destino.pathname)) && (p.search === undefined || p.search === destino.search));
}

async function imagem(req, res, u) {
  const regras = regrasDeImagem();
  if (!regras) return texto(req, res, 404, "vercel.json não tem a parte \"images\": na Vercel este endereço não existiria.");
  const largura = Number(u.searchParams.get("w")), qualidade = Number(u.searchParams.get("q"));
  if (!(regras.sizes || []).includes(largura)) return texto(req, res, 400, "A largura w=" + u.searchParams.get("w") + " não está em images.sizes (vercel.json).");
  if (!(qualidade >= 1 && qualidade <= 100) || (regras.qualities && !regras.qualities.includes(qualidade))) return texto(req, res, 400, "A qualidade q=" + u.searchParams.get("q") + " não está em images.qualities (vercel.json).");
  let destino;
  try { destino = new URL(u.searchParams.get("url") || ""); } catch (erro) { return texto(req, res, 400, "O endereço da imagem (url) é inválido."); }
  if (!/^https?:$/.test(destino.protocol) || !enderecoPermitido(regras, destino)) return texto(req, res, 400, "O endereço " + destino.href + " não está liberado em vercel.json (images.domains).");

  const r = await comMemoria("imagem " + destino.href, async () => {
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(), 15000);
    try {
      const resposta = await fetch(destino, { signal: controle.signal });
      const tipo = resposta.headers.get("content-type") || "";
      if (!resposta.ok || !/^image\//.test(tipo)) return { status: resposta.ok ? 400 : resposta.status, tipo: "", corpo: null, valePor: 0 };
      return { status: 200, tipo, corpo: Buffer.from(await resposta.arrayBuffer()), valePor: 3600 };
    } catch (erro) {
      return { status: 502, tipo: "", corpo: null, valePor: 0 };
    } finally {
      clearTimeout(relogio);
    }
  });
  if (r.status !== 200) return texto(req, res, r.status, "Não consegui buscar a imagem (" + r.status + "): " + destino.href);
  enviar(req, res, 200, { "Content-Type": r.tipo, "Content-Length": r.corpo.length, "Cache-Control": "public, max-age=3600", "x-servidor-local": r.origem }, r.corpo);
}

// ───────────────────────── As páginas e os arquivos do site ─────────────────────────
function arquivo(req, res, u) {
  if (req.method !== "GET" && req.method !== "HEAD") return texto(req, res, 405, "Só GET");
  let pedido;
  try { pedido = decodeURIComponent(u.pathname); } catch (erro) { return texto(req, res, 400, "Endereço inválido"); }
  if (pedido.endsWith("/")) pedido += "index.html";
  const cheio = path.join(RAIZ, pedido);
  if (!cheio.startsWith(RAIZ + path.sep) || pedido.split("/").some((parte) => parte.startsWith("."))) return texto(req, res, 404, "Não encontrado");
  fs.stat(cheio, (erro, dados) => {
    if (erro) return texto(req, res, 404, "Não encontrado: " + pedido);
    if (dados.isDirectory()) return enviar(req, res, 301, { "Location": u.pathname + "/" + u.search, "Cache-Control": "no-store" }, "");
    /* sem guardar nada: cada alteração no site aparece assim que a página é recarregada */
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(cheio).toLowerCase()] || "application/octet-stream", "Content-Length": dados.size, "Cache-Control": "no-store" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(cheio).on("error", () => res.destroy()).pipe(res);
  });
}

const servidor = http.createServer((req, res) => {
  let u;
  try { u = new URL(req.url, "http://localhost"); } catch (erro) { return texto(req, res, 400, "Endereço inválido"); }
  const funcao = /^\/api\/([a-z0-9-]+)\/?$/.exec(u.pathname);
  const tarefa = funcao ? api(req, res, funcao[1], u.pathname + u.search) : u.pathname === "/_vercel/image" ? imagem(req, res, u) : arquivo(req, res, u);
  Promise.resolve(tarefa).catch((erro) => {
    console.error("✗ " + req.url + ": " + ((erro && erro.stack) || erro));
    if (!res.headersSent) texto(req, res, 500, "Erro no servidor local"); else res.destroy();
  });
});
servidor.on("error", (erro) => {
  console.error(erro.code === "EADDRINUSE" ? "A porta " + PORTA + " já está em uso. Tente outra:  node tools/servidor-local.js 3000" : String(erro));
  process.exit(1);
});
servidor.listen(PORTA, "0.0.0.0", () => {
  console.log("Site em  http://localhost:" + PORTA + "   (Ctrl+C para parar)");
});
