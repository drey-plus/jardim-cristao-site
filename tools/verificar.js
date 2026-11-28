#!/usr/bin/env node
/* =========================================================
   VERIFICAR O SITE — confere tudo o que precisa existir antes de publicar.

   Uso, na pasta do site:
     node tools/verificar.js

   O que ele confere:
     1. todo arquivo chamado por uma página (src="…", href="…") existe;
     2. todo link para um trecho de outra página (pagina.html#trecho) existe;
     3. todo link de menu/rodapé aponta para uma página que existe;
     4. os arquivos de assets/ chamados pelo CSS, pelo sw.js e pela lista de
        vídeos/testemunhos existem;
     5. todo .js passa na checagem de sintaxe do Node;
     6. manifest.webmanifest e vercel.json são JSON válido;
     7. nenhuma página tem id repetido.

   Sai com código 1 se achar problema — é o que o GitHub Actions usa.
   ========================================================= */
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RAIZ = path.resolve(__dirname, "..");
const problemas = [];
const avisos = [];

function completo(p) { return path.join(RAIZ, p); }
function existe(p) { return fs.existsSync(completo(p)); }
function ler(p) { return fs.readFileSync(completo(p), "utf8"); }
function rel(p) { return p.split(path.sep).join("/"); }

/* Arquivo interno (cópia de conferência, não é página do site) */
function ehInterno(nome) { return /^(Igreja |Prévia)/.test(nome) || nome.startsWith("."); }

function ehExterno(url) {
  return !url || /^([a-z]+:)?\/\//i.test(url) || /^(data:|mailto:|tel:|javascript:|#)/i.test(url);
}

/* ---------- 1. páginas ---------- */
const paginas = fs.readdirSync(RAIZ).filter((f) => f.endsWith(".html") && !ehInterno(f)).sort();
if (!paginas.length) problemas.push("nenhuma página .html encontrada na raiz");

const idsPorPagina = {};
const conteudo = {};

for (const pagina of paginas) {
  let html;
  try { html = ler(pagina); } catch (erro) { problemas.push(pagina + ": não consegui ler (" + erro.message + ")"); continue; }
  conteudo[pagina] = html;

  const ids = new Set();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1]);
  idsPorPagina[pagina] = ids;

  /* id repetido */
  const contagem = new Map();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) contagem.set(m[1], (contagem.get(m[1]) || 0) + 1);
  for (const [id, n] of contagem) if (n > 1) problemas.push(pagina + ": id repetido \"" + id + "\" (" + n + " vezes)");

  /* src e href */
  for (const m of html.matchAll(/\b(src|href)="([^"]*)"/g)) {
    const url = m[2].trim();
    if (ehExterno(url)) continue;
    const semTrecho = url.split("#")[0].split("?")[0];
    if (!semTrecho) continue;                                  /* só "#trecho" na mesma página */
    if (!existe(semTrecho)) {
      problemas.push(pagina + ": arquivo não existe → " + url);
      continue;
    }
    if (url.includes("#") && semTrecho.endsWith(".html")) {    /* trecho de outra página */
      const trecho = decodeURIComponent(url.split("#")[1] || "");
      if (trecho && idsPorPagina[semTrecho] && !idsPorPagina[semTrecho].has(trecho) && !conteudo[semTrecho].includes('id="' + trecho + '"')) {
        avisos.push(pagina + ": trecho #" + trecho + " não existe em " + semTrecho);
      }
    }
  }

  /* imagens sem alt/dimensão */
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/alt=/.test(m[0])) avisos.push(pagina + ": <img> sem alt → " + m[0].slice(0, 90));
  }
  for (const m of html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)) {
    if (!/defer|async|type="module"/.test(m[0]) && !m[0].includes("type=")) {
      avisos.push(pagina + ": script sem defer → " + m[1]);
    }
  }
}

/* ---------- 2. CSS ---------- */
if (existe("assets/styles.css")) {
  const css = ler("assets/styles.css");
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    const url = m[1].trim();
    if (ehExterno(url) || url.startsWith("data:")) continue;
    const alvo = rel(path.join("assets", url.split("?")[0].split("#")[0]));
    if (!existe(alvo)) problemas.push("assets/styles.css: arquivo não existe → " + alvo);
  }
} else {
  problemas.push("assets/styles.css não encontrado");
}

/* ---------- 3. service worker ---------- */
if (existe("sw.js")) {
  const sw = ler("sw.js");
  const bloco = /ESSENCIAIS\s*=\s*\[([\s\S]*?)\]/.exec(sw);
  if (!bloco) avisos.push("sw.js: não achei a lista ESSENCIAIS (confira à mão)");
  else for (const m of bloco[1].matchAll(/"([^"]+)"/g)) {
    if (!existe(m[1])) problemas.push("sw.js: arquivo não existe → " + m[1]);
  }
} else {
  problemas.push("sw.js não encontrado");
}

/* ---------- 4. listas de vídeos e testemunhos ---------- */
for (const arquivo of ["assets/videos-data.js", "assets/testemunhos-data.js"]) {
  if (!existe(arquivo)) { problemas.push(arquivo + " não encontrado"); continue; }
  for (const m of ler(arquivo).matchAll(/["'](assets\/[^"']+\.(?:jpg|jpeg|png|webp))["']/g)) {
    if (!existe(m[1])) problemas.push(arquivo + ": capa não existe → " + m[1]);
  }
}

/* ---------- 5. sintaxe dos .js ---------- */
const arquivosJs = [];
function juntarJs(dir) {
  if (!fs.existsSync(completo(dir))) return;
  for (const item of fs.readdirSync(completo(dir), { withFileTypes: true })) {
    const p = rel(path.join(dir, item.name));
    if (item.isDirectory()) { if (!["node_modules", ".git"].includes(item.name)) juntarJs(p); }
    else if (item.name.endsWith(".js")) arquivosJs.push(p);
  }
}
fs.readdirSync(RAIZ, { withFileTypes: true })
  .filter((i) => i.isFile() && i.name.endsWith(".js") && !i.name.startsWith("."))
  .forEach((i) => arquivosJs.push(i.name));
["assets", "api", "tools"].forEach(juntarJs);

for (const arquivo of arquivosJs) {
  const r = spawnSync(process.execPath, ["--check", completo(arquivo)], { encoding: "utf8" });
  if (r.status !== 0) {
    const motivo = (r.stderr || "").split("\n").filter(Boolean).slice(0, 3).join(" ");
    problemas.push("erro de sintaxe em " + arquivo + " → " + motivo);
  }
}

/* ---------- 6. JSON ---------- */
for (const arquivo of ["manifest.webmanifest", "vercel.json"]) {
  if (!existe(arquivo)) { problemas.push(arquivo + " não encontrado"); continue; }
  try { JSON.parse(ler(arquivo)); } catch (erro) { problemas.push(arquivo + ": JSON inválido → " + erro.message); }
}

/* manifest: ícones existem? */
if (existe("manifest.webmanifest")) {
  try {
    const manifest = JSON.parse(ler("manifest.webmanifest"));
    for (const icone of manifest.icons || []) if (icone.src && !existe(icone.src)) problemas.push("manifest: ícone não existe → " + icone.src);
    if (manifest.start_url && !existe(manifest.start_url)) problemas.push("manifest: start_url não existe → " + manifest.start_url);
  } catch (erro) { /* já registrado acima */ }
}

/* ---------- 7. páginas essenciais ---------- */
for (const obrigatoria of ["index.html", "privacidade.html", "termos.html", "contato.html", "sobre.html", "robots.txt"]) {
  if (!existe(obrigatoria)) problemas.push("arquivo essencial ausente → " + obrigatoria);
}

/* ---------- resultado ---------- */
console.log("\nVerificando " + paginas.length + " páginas, " + arquivosJs.length + " arquivos .js…\n");

if (avisos.length) {
  console.log("Avisos (" + avisos.length + "):");
  for (const a of avisos) console.log("  · " + a);
  console.log("");
}

if (problemas.length) {
  console.log("PROBLEMAS (" + problemas.length + "):");
  for (const p of problemas) console.log("  ✗ " + p);
  console.log("\nCorrija os itens acima antes de publicar.\n");
  process.exitCode = 1;
} else {
  console.log("Tudo certo: todos os arquivos existem, o JavaScript tem sintaxe válida e os JSON estão corretos.\n");
}
