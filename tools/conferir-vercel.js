/* =========================================================
   CONFERIR A PUBLICAÇÃO NA VERCEL  —  node tools/conferir-vercel.js
   ---------------------------------------------------------
   A Vercel não publica o repositório inteiro: o arquivo .vercelignore
   deixa de fora as ferramentas, os documentos internos e o material de
   trabalho. Se um arquivo que o site usa cair numa pasta ignorada, tudo
   funciona no computador e QUEBRA no site publicado — é o tipo de erro
   mais difícil de achar.

   Este programa compara os dois lados:
     1. o que a Vercel vai publicar (todo arquivo versionado menos o .vercelignore);
     2. o que as páginas realmente pedem (imagens, CSS, JavaScript, Bíblia, fontes…).

   Também confere: vercel.json válido, /api/ com as duas funções, a lista do
   service worker (sw.js), o sitemap, o robots.txt e a página 404.

   Uso (na pasta do site):   node tools/conferir-vercel.js
   Sai com erro (código 1) se algo que o site usa não for publicado.
   ========================================================= */
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
let falhas = 0;
function conferir(ok, texto, detalhe) {
  if (ok) console.log("   ok — " + texto);
  else { falhas++; console.log("   FALHOU — " + texto + (detalhe ? "\n            " + detalhe : "")); }
}

/* ---------- 1) o que a Vercel publica ---------- */
const ignorados = fs.readFileSync(path.join(ROOT, ".vercelignore"), "utf8")
  .split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));

/* Regras do .vercelignore, como a Vercel entende:
     /pasta        → a pasta inteira, a partir da raiz
     /arquivo.ext  → aquele arquivo na raiz
     /*.md         → todo .md da raiz (os de dentro das pastas continuam)
     *.zip         → qualquer .zip, em qualquer pasta
   "*" quer dizer "qualquer coisa menos barra". */
function viraRegra(bruto) {
  const raiz = bruto.startsWith("/");
  const corpo = (raiz ? bruto.slice(1) : bruto).replace(/\/$/, "");
  /* pasta: termina com "/" ou não tem extensão e não tem curinga (/tools, /docs, google_drive/) */
  const pasta = bruto.endsWith("/") || (!corpo.includes("*") && !path.extname(corpo));
  const regex = new RegExp("^" + corpo.split("").map(c =>
    c === "*" ? "[^/]*" : c === "?" ? "." : c.replace(/[.+^${}()|[\]\\]/g, "\\$&")
  ).join("") + "$");
  return { raiz, corpo, pasta, regex };
}
const regras = ignorados.map(viraRegra);

function padraoIgnora(rel) {
  const nome = rel.split("/").pop();
  return regras.some(r => {
    if (r.pasta) {
      if (r.raiz) return rel === r.corpo || rel.startsWith(r.corpo + "/");
      return rel === r.corpo || rel.startsWith(r.corpo + "/") || rel.includes("/" + r.corpo + "/");
    }
    return r.regex.test(r.raiz ? rel : nome);        // sem "/" na frente: vale em qualquer pasta
  });
}

let versionados;
try {
  versionados = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" })
    .split("\n").map(l => l.trim()).filter(Boolean);
} catch (erro) {
  console.error("Não consegui ler a lista do git (git ls-files).");
  process.exit(2);
}
const publicados = new Set(versionados.filter(f => !padraoIgnora(f)));
const naoPublicados = versionados.filter(f => padraoIgnora(f));

/* --listar: só a lista do que vai para o ar, um caminho por linha (usado pelo
   tools/empacotar-publicacao.py para montar o .zip de publicação). */
if (process.argv.includes("--listar")) {
  [...publicados].sort().forEach(f => process.stdout.write(f + "\n"));
  process.exit(0);
}

console.log("▶ Conferindo a publicação na Vercel\n");
console.log("   arquivos versionados: " + versionados.length +
  " · vão para o ar: " + publicados.size + " · ficam de fora: " + naoPublicados.length + "\n");

/* ---------- 2) o que as páginas pedem ---------- */
const paginas = versionados.filter(f => f.endsWith(".html"));
const pedidos = new Set();
for (const pagina of paginas) {
  const html = fs.readFileSync(path.join(ROOT, pagina), "utf8");
  const base = path.posix.dirname(pagina);
  const achados = html.matchAll(/(?:href|src)="([^"#?]+)"/g);
  for (const m of achados) {
    const alvo = m[1];
    if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(alvo) || alvo === "" || alvo.endsWith("/")) continue;
    const rel = path.posix.normalize(path.posix.join(base, alvo));
    if (rel === ".." || rel.startsWith("../")) continue;          // fora do repositório: não é nosso
    pedidos.add(rel);
  }
}
const faltandoNoRepo = [...pedidos].filter(f => !versionados.includes(f));
const faltandoNoAr = [...pedidos].filter(f => versionados.includes(f) && !publicados.has(f));

conferir(faltandoNoRepo.length === 0, paginas.length + " páginas: tudo o que elas pedem existe no repositório",
  faltandoNoRepo.join(", "));
conferir(faltandoNoAr.length === 0, "tudo o que as páginas pedem também é publicado (nada preso no .vercelignore)",
  faltandoNoAr.join(", "));

/* ---------- 3) o service worker (site que atualiza sozinho) ---------- */
const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const essenciais = (sw.match(/var ESSENCIAIS\s*=\s*\[([\s\S]*?)\]/) || [, ""])[1];
const listaSW = [...essenciais.matchAll(/"([^"]+)"/g)].map(m => m[1]);
const swRuins = listaSW.filter(f => !publicados.has(f));
conferir(listaSW.length >= 8 && swRuins.length === 0,
  "sw.js: " + listaSW.length + " arquivos guardados para abrir sem internet, todos publicados",
  swRuins.join(", "));
const versaoSW = (sw.match(/var CACHE\s*=\s*"([^"]+)"/) || [, ""])[1];
conferir(/^jardim-v\d+$/.test(versaoSW), "sw.js: nome do cache com a versão (" + versaoSW + ")");

/* ---------- 4) arquivos que o site publicado precisa ter ---------- */
["index.html", "404.html", "robots.txt", "sitemap.xml", "manifest.webmanifest",
 "sw.js", "vercel.json", "assets/og.jpg", "assets/app.js", "assets/styles.css",
 "api/videos.js", "api/testemunhos.js", "assets/biblia/indice.js", "assets/biblia/LICENCAS.txt",
 "assets/versiculos-data.js"].forEach(f =>
  conferir(publicados.has(f), f + " é publicado"));

/* ---------- 5) vercel.json ---------- */
let config = null;
try { config = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")); }
catch (erro) { conferir(false, "vercel.json é um JSON válido", erro.message); }
if (config) {
  conferir(JSON.parse(JSON.stringify(config)) !== null, "vercel.json é um JSON válido");
  const cabecalhos = JSON.stringify(config.headers || []);
  conferir(/sw\.js/.test(cabecalhos) && /no-cache|max-age=0/.test(cabecalhos),
    "vercel.json: o sw.js chega sempre novo (senão o site publicado demora a atualizar)");
  conferir(/X-Content-Type-Options/i.test(cabecalhos), "vercel.json: cabeçalhos de segurança ligados");
  conferir(!config.buildCommand && !config.outputDirectory,
    "vercel.json não pede build: o site é publicado como é (sem etapa que possa falhar)");
}

/* ---------- 6) resumo ---------- */
if (falhas) {
  console.log("\n" + falhas + " PROBLEMA(S) NA PUBLICAÇÃO ❌");
  process.exit(1);
}
console.log("\nPUBLICAÇÃO TUDO OK ✅");
