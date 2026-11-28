#!/usr/bin/env node
/*
 * Gera o SITE INTEIRO EM UM ÚNICO ARQUIVO:  site-em-arquivo-unico/index.html
 *
 * Para que serve: um arquivo só, com as páginas, as cores, as letras e as imagens
 * dentro dele. Abre em qualquer navegador (Chrome, Safari, Edge, Firefox), sem
 * internet, e pode ser enviado sozinho por e-mail ou WhatsApp.
 * NÃO é o arquivo para publicar: o site que vai para o ar são as páginas normais.
 *
 * Como usar (na pasta do site):
 *     npm install jsdom                    (uma vez só)
 *     node tools/arquivo-unico/gerar.js
 *
 * Mudou o site? Rode de novo. O arquivo é sempre refeito a partir das páginas
 * normais (index.html, sobre.html…), do assets/styles.css e do assets/app.js,
 * então nunca é preciso editar o arquivo único à mão.
 *
 * O que o programa faz:
 *   1. abre cada página e deixa o app.js montar cabeçalho e rodapé, como no navegador;
 *   2. junta o conteúdo das páginas num arquivo só e troca os links ("sobre.html" → "#sobre");
 *   3. coloca dentro do arquivo o CSS, as imagens e as letras (fontes);
 *   4. confere o resultado (links, imagens, navegação) antes de gravar.
 */
"use strict";

const fs = require("fs");
const path = require("path");

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require("jsdom"));
} catch (e) {
  console.error("Falta o pacote jsdom. Na pasta do site, rode uma vez:  npm install jsdom");
  process.exit(2);
}

const AQUI = __dirname;
const RAIZ = path.resolve(AQUI, "..", "..");                       // pasta do site
const SAIDA = path.resolve(process.env.UNICO_SAIDA || path.join(RAIZ, "site-em-arquivo-unico", "index.html"));
const ID_INICIO = "inicio";                                        // nome da página inicial dentro do arquivo
const TIPOS = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".avif": "image/avif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
};
// atributos que apontam para o id de outro elemento
const REFERENCIAS = ["for", "aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "aria-details",
  "aria-errormessage", "aria-activedescendant", "list", "form", "headers", "data-copy-msg"];

const avisos = [];
const avisar = (msg) => { if (!avisos.includes(msg)) avisos.push(msg); };
const parar = (msg) => { console.error("\n❌ " + msg + "\n"); process.exit(1); };
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escTexto = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const jsonNoScript = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");
const scriptSeguro = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
const cssSeguro = (css) => css.replace(/<\/(style)/gi, "<\\/$1");
const ehLocal = (url) => !!url && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url.trim());   // sem "http:", "data:", "#"…

/* ───────────────────────── Arquivos embutidos ───────────────────────── */
const embutidos = new Map();     // caminho dentro do site → { uri, bytes }

function caminhoNoSite(url, pastaBase, quem) {
  let limpo = url.trim().split(/[?#]/)[0];
  try { limpo = decodeURIComponent(limpo); } catch (e) { /* fica como está */ }
  const abs = path.resolve(RAIZ, pastaBase || "", limpo);
  if (!abs.startsWith(RAIZ + path.sep)) parar(`"${url}" (em ${quem}) aponta para fora da pasta do site.`);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) parar(`Arquivo não encontrado: "${url}" (usado em ${quem}).`);
  return { abs, rel: path.relative(RAIZ, abs).split(path.sep).join("/") };
}

function embutir(url, pastaBase, quem) {
  const { abs, rel } = caminhoNoSite(url, pastaBase, quem);
  let reg = embutidos.get(rel);
  if (!reg) {
    const tipo = TIPOS[path.extname(abs).toLowerCase()];
    if (!tipo) parar(`Não sei embutir arquivos "${path.extname(abs)}": "${url}" (usado em ${quem}).`);
    const dados = fs.readFileSync(abs);
    reg = { rel, uri: `data:${tipo};base64,${dados.toString("base64")}`, bytes: dados.length };
    embutidos.set(rel, reg);
  }
  return reg;
}

function embutirUrlsDoCss(css, pastaBase, quem) {
  if (/@import\b/i.test(css)) avisar(`${quem}: há um @import; ele não é levado para o arquivo único.`);
  return css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s][^)]*?))\s*\)/g, (tudo, a, b, c) => {
    const url = a !== undefined ? a : b !== undefined ? b : c;
    return ehLocal(url) ? `url("${embutir(url, pastaBase, quem).uri}")` : tudo;
  });
}

/* ───────────────────────── 1. Abrir as páginas ───────────────────────── */
const codigoDosScripts = new Map();   // caminho → código
const scriptsPorPagina = [];          // para cada página, a lista de scripts na ordem em que ela os carrega
const cssDoSite = new Map();       // caminho → CSS

function abrirPagina(arquivo) {
  const errosJs = [];
  const consoleVirtual = new VirtualConsole();
  consoleVirtual.on("jsdomError", (e) => {
    const msg = String((e && e.message) || e);
    if (!/not implemented/i.test(msg)) errosJs.push(msg);
  });
  const dom = new JSDOM(fs.readFileSync(path.join(RAIZ, arquivo), "utf8"), {
    url: "http://localhost/" + arquivo, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: consoleVirtual,
  });
  const w = dom.window, d = w.document;
  // “modo estático” do app.js: sem relógios e sem nada que dependa do dia e da hora
  // (o próximo culto e o versículo do dia são calculados depois, quando a pessoa abre o arquivo)
  w.__JC_ESTATICO = true;

  d.querySelectorAll('link[rel~="stylesheet"][href]').forEach((link) => {
    const href = link.getAttribute("href");
    if (!ehLocal(href)) { avisar(`${arquivo}: a folha de estilos externa ${href} não entra no arquivo único.`); return; }
    const { abs, rel } = caminhoNoSite(href, "", arquivo);
    if (!cssDoSite.has(rel)) cssDoSite.set(rel, fs.readFileSync(abs, "utf8"));
  });

  // roda os scripts da página na ordem em que ela os carrega (site-data.js, app.js…)
  const destaPagina = [];
  scriptsPorPagina.push(destaPagina);
  d.querySelectorAll("script").forEach((s) => {
    const tipo = (s.getAttribute("type") || "").trim().toLowerCase();
    if (tipo && !/^(?:text|application)\/(?:java|ecma)script$/.test(tipo)) {
      if (tipo === "module") avisar(`${arquivo}: scripts do tipo "module" não entram no arquivo único.`);
      return;                                                     // JSON-LD e outros dados: não são programa
    }
    const src = s.getAttribute("src");
    if (!src) { avisar(`${arquivo}: há um <script> escrito dentro da página; ele não entra no arquivo único.`); return; }
    if (!ehLocal(src)) { avisar(`${arquivo}: o script externo ${src} não entra no arquivo único.`); return; }
    const { abs, rel } = caminhoNoSite(src, "", arquivo);
    if (!codigoDosScripts.has(rel)) codigoDosScripts.set(rel, fs.readFileSync(abs, "utf8"));
    destaPagina.push(rel);
    try { w.eval(codigoDosScripts.get(rel)); }
    catch (e) { parar(`Erro ao rodar ${rel} na página ${arquivo}: ${e.message}`); }
  });
  if (errosJs.length) parar(`Erro de script na página ${arquivo}: ${errosJs[0]}`);

  const main = d.querySelector("main");
  if (!main) parar(`${arquivo}: não achei a área <main> da página.`);
  const stem = arquivo.replace(/\.html$/i, "");
  return {
    arquivo, stem, w, d, main,
    id: stem === "index" ? ID_INICIO : stem.toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
    titulo: d.title.trim(),
    cabecalho: d.getElementById("site-header") || d.querySelector("body > header"),
    rodape: d.getElementById("site-footer") || d.querySelector("body > footer"),
    mapaIds: {},
  };
}

const arquivosHtml = fs.readdirSync(RAIZ).filter((f) => /\.html$/i.test(f)).sort();
if (!arquivosHtml.includes("index.html")) parar(`Não achei index.html em ${RAIZ}.`);
let paginas = arquivosHtml.map(abrirPagina);

// ordem: início, depois a ordem do menu do site, depois as demais
const inicial = paginas.find((p) => p.stem === "index");
const dadosDoSite = inicial.w.SITE_DATA || {};
const ordemMenu = (dadosDoSite.nav || []).map((n) => String(n.href || "").replace(/\.html.*$/i, ""));
const posicao = (p) => (p === inicial ? -1 : ordemMenu.includes(p.stem) ? ordemMenu.indexOf(p.stem) : 1000);
paginas = paginas.slice().sort((a, b) => posicao(a) - posicao(b) || a.stem.localeCompare(b.stem));
const porStem = Object.fromEntries(paginas.map((p) => [p.stem, p]));
{
  const idsDePagina = paginas.map((p) => p.id);
  const repetido = idsDePagina.find((v, i) => idsDePagina.indexOf(v) !== i);
  if (repetido) parar(`Duas páginas ficariam com o mesmo nome dentro do arquivo: "${repetido}". Renomeie um dos arquivos .html.`);
}

/* ───────────────────────── 2. Ids: nenhum pode se repetir no arquivo ───────────────────────── */
const idsUsados = new Set(paginas.map((p) => p.id));
[inicial.cabecalho, inicial.rodape, inicial.main].forEach((el) => {
  if (!el) return;
  if (el.id) idsUsados.add(el.id);
  if (el !== inicial.main) el.querySelectorAll("[id]").forEach((x) => idsUsados.add(x.id));
});
const idsNoCodigo = new Set();           // ids que os scripts do site procuram pelo nome
codigoDosScripts.forEach((codigo) => {
  for (const m of codigo.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) idsNoCodigo.add(m[1]);
});
const renomeados = {};                   // "dizimos-e-ofertas#solidario" → "dizimos-e-ofertas-solidario"
paginas.forEach((p) => {
  p.main.querySelectorAll("[id]").forEach((el) => {
    const original = el.id;
    let novo = original;
    if (idsUsados.has(novo)) {
      novo = `${p.id}-${original}`;
      for (let n = 2; idsUsados.has(novo); n++) novo = `${p.id}-${original}-${n}`;
      if (idsNoCodigo.has(original)) {
        parar(`O id "${original}" é usado pelos scripts do site e aparece em mais de uma página ` +
              `(a segunda é ${p.arquivo}). Dê nomes diferentes a eles para gerar o arquivo único.`);
      }
      renomeados[`${p.stem}#${original}`] = novo;
    }
    idsUsados.add(novo);
    if (!(original in p.mapaIds)) p.mapaIds[original] = novo;
    el.id = novo;
  });
});

/* ───────────────────────── 3. Ajustar o conteúdo de cada parte ───────────────────────── */
function linkInterno(href, quem) {
  const m = /^(?:\.\/)?([^\/#?:]+)\.html(?:#(.*))?$/i.exec(href);
  if (!m) return null;
  const pg = porStem[m[1]];
  if (!pg) { avisar(`${quem}: link para uma página que não existe (${href}).`); return null; }
  if (!m[2]) return "#" + pg.id;
  const trecho = pg.mapaIds[m[2]];
  if (!trecho) { avisar(`${quem}: o link ${href} aponta para um trecho que não existe; ficou apontando para a página.`); return "#" + pg.id; }
  return "#" + trecho;
}

const whatsapp = (dadosDoSite.contato && dadosDoSite.contato.whatsappUrl) || "";

function ajustar(raiz, d, pg, quem) {
  // comentários de edição (✏️ EDITE…) são para quem mexe nas páginas normais; aqui só pesam
  const andarilho = d.createTreeWalker(raiz, 128 /* comentários */);
  const comentarios = [];
  while (andarilho.nextNode()) comentarios.push(andarilho.currentNode);
  comentarios.forEach((c) => c.remove());

  // referências a ids que mudaram de nome dentro desta página
  if (pg) {
    REFERENCIAS.forEach((attr) => {
      raiz.querySelectorAll(`[${attr}]`).forEach((el) => {
        el.setAttribute(attr, el.getAttribute(attr).split(/\s+/).map((id) => pg.mapaIds[id] || id).join(" "));
      });
    });
  }

  raiz.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href").trim();
    if (href.startsWith("#")) {
      const id = href.slice(1);
      if (pg && pg.mapaIds[id]) a.setAttribute("href", "#" + pg.mapaIds[id]);
      return;
    }
    const interno = linkInterno(href, quem);
    if (interno) { a.setAttribute("href", interno); return; }
    if (/^https?:/i.test(href)) {                      // outros sites sempre em outra aba: a prévia continua aberta
      if (!a.getAttribute("target")) a.setAttribute("target", "_blank");
      if (!a.getAttribute("rel")) a.setAttribute("rel", "noopener");
    } else if (ehLocal(href)) {
      avisar(`${quem}: o link "${href}" aponta para um arquivo que não vai dentro do arquivo único.`);
    }
  });

  raiz.querySelectorAll("img").forEach((img) => {
    const src = (img.getAttribute("src") || "").trim();
    if (ehLocal(src)) {
      const reg = embutir(src, "", quem);
      img.setAttribute("src", reg.uri);
      img.setAttribute("data-asset", reg.rel);       // usado por antes.js quando o app.js remonta cabeçalho/rodapé
    } else if (/^(?:https?:)?\/\//i.test(src)) {
      avisar(`${quem}: a imagem ${src} vem da internet e só aparece com conexão.`);
    }
    img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.removeAttribute("loading");
  });
  raiz.querySelectorAll("video, audio, source, track, iframe, object, embed").forEach((el) => {
    ["src", "poster", "data", "srcset"].forEach((attr) => {
      const v = el.getAttribute(attr);
      if (!v) return;
      if (ehLocal(v)) parar(`${quem}: <${el.localName} ${attr}="${v}"> usa um arquivo local; o gerador ainda não embute esse tipo.`);
      avisar(`${quem}: <${el.localName}> carrega ${v.slice(0, 60)} da internet e só aparece com conexão.`);
    });
  });
  raiz.querySelectorAll("[style]").forEach((el) => {
    const estilo = el.getAttribute("style");
    if (estilo.includes("url(")) el.setAttribute("style", embutirUrlsDoCss(estilo, "", quem));
  });

  // já foi tudo preenchido pelo app.js ao abrir a página; no arquivo único o conteúdo fica sempre visível
  raiz.querySelectorAll("[data-bind]").forEach((el) => { el.removeAttribute("data-bind"); el.removeAttribute("data-wa-text"); });
  raiz.querySelectorAll("[data-reveal]").forEach((el) => {
    el.removeAttribute("data-reveal");
    el.classList.remove("is-in");
    if (!el.getAttribute("class")) el.removeAttribute("class");
  });

  // o que só funciona com JavaScript some quando ele não está disponível
  raiz.querySelectorAll("button").forEach((b) => { if (!b.closest("form")) b.classList.add("so-com-js"); });
  raiz.querySelectorAll("form:not([action])").forEach((form) => {
    form.classList.add("so-com-js");
    const nota = d.createElement("div");
    nota.className = "note-box so-sem-js";
    nota.innerHTML = "<p>Este formulário não funciona neste visualizador." + (whatsapp ? " Fale direto com a igreja:" : "") + "</p>" +
      (whatsapp ? `<p style="margin:0"><a class="btn btn-primary" target="_blank" rel="noopener" href="${escAttr(whatsapp +
        (whatsapp.includes("?") ? "&" : "?") + "text=" + encodeURIComponent("Olá! Vim pelo site e gostaria de planejar minha visita."))}">Chamar no WhatsApp</a></p>` : "");
    form.after(nota);
  });
}

paginas.forEach((p) => ajustar(p.main, p.d, p, p.arquivo));

// cabeçalho e rodapé: os da página inicial, sem o "item ativo" (quem marca é depois.js)
const semItemAtivo = (el) => {
  el.querySelectorAll(".is-active").forEach((x) => x.classList.remove("is-active"));
  el.querySelectorAll("[aria-current]").forEach((x) => x.removeAttribute("aria-current"));
  return el;
};
["cabecalho", "rodape"].forEach((parte) => {
  if (!inicial[parte]) { avisar(`Não achei o ${parte} na página inicial; o arquivo único fica sem ele.`); return; }
  const modelo = semItemAtivo(inicial[parte].cloneNode(true)).innerHTML;
  paginas.forEach((p) => {
    if (p !== inicial && p[parte] && semItemAtivo(p[parte].cloneNode(true)).innerHTML !== modelo) {
      avisar(`O ${parte} de ${p.arquivo} é diferente do da página inicial; no arquivo único vale o da página inicial.`);
    }
  });
  semItemAtivo(inicial[parte]);
  if (inicial[parte].hasAttribute("data-active")) inicial[parte].setAttribute("data-active", "");
  ajustar(inicial[parte], inicial.d, null, parte === "cabecalho" ? "cabeçalho" : "rodapé");
});

/* ───────────────────────── 4. CSS, fontes e scripts ───────────────────────── */
let css = "";
cssDoSite.forEach((texto, rel) => { css += `\n/* ---- ${rel} ---- */\n` + embutirUrlsDoCss(texto, path.posix.dirname(rel), rel) + "\n"; });
if (!css) avisar("Nenhuma folha de estilos local foi encontrada nas páginas.");

// Regras só do arquivo único
// largura de tela abaixo da qual o menu com ícones some e entra o botão ☰ (lida do CSS do site)
const larguraMenu = /@media\s*\(\s*max-width\s*:\s*(\d+)px\s*\)\s*\{[^@]*?\.nav-links\b[^{}]*\{\s*display\s*:\s*none/.exec(css);
if (!larguraMenu) avisar("Não achei no CSS a largura em que o menu vira ☰; usei 1080px.");
const cssExtras = fs.readFileSync(path.join(AQUI, "extras.css"), "utf8")
  .replace("__PAGINA_DA_VEZ__", paginas.map((p) => `.js[data-atual="${p.id}"] [data-pagina="${p.id}"]`).join(",\n") + "{display:block}")
  .replace(/__LARGURA_MENU__/g, larguraMenu ? larguraMenu[1] : "1080");

const codigoAntes = fs.readFileSync(path.join(AQUI, "antes.js"), "utf8");
const codigoDepois = fs.readFileSync(path.join(AQUI, "depois.js"), "utf8");
// Ordem dos scripts: a da página que carrega mais scripts (os dados vêm antes; o app.js, que usa os dados, por último)
const ordem = [];
scriptsPorPagina.slice().sort((a, b) => b.length - a.length).forEach((lista) => {
  lista.forEach((rel, i) => {
    if (ordem.includes(rel)) return;
    const depoisDe = lista.slice(0, i).map((r) => ordem.indexOf(r)).filter((k) => k >= 0);
    ordem.splice(depoisDe.length ? Math.max(...depoisDe) + 1 : 0, 0, rel);
  });
});
const blocosDeScript = [];
ordem.forEach((rel, i) => {
  if (i === ordem.length - 1) blocosDeScript.push(["tools/arquivo-unico/antes.js", codigoAntes]);   // antes do último (o app.js)
  blocosDeScript.push([rel, codigoDosScripts.get(rel)]);
});
const config = { inicio: ID_INICIO, arquivos: Object.fromEntries(paginas.map((p) => [p.stem, p.id])), renomeados };
blocosDeScript.push(["tools/arquivo-unico/depois.js", `window.__jcCfg=${jsonNoScript(config)};\n` + codigoDepois]);

// Vai no <head>, antes de qualquer conteúdo: liga o modo "uma página por vez" e já escolhe a página
// certa (assim a tela não pisca). Se a navegação não ligar até o fim do carregamento, desfaz.
const idsDePaginas = Object.fromEntries(paginas.map((p) => [p.id, 1]));
const trechos = {};
paginas.forEach((p) => p.main.querySelectorAll("[id]").forEach((el) => { trechos[el.id] = p.id; }));
const scriptDoHead =
  `(function(w,d){var h=d.documentElement,P=${jsonNoScript(idsDePaginas)},T=${jsonNoScript(trechos)},t=Object.prototype.hasOwnProperty,i="";` +
  `try{i=decodeURIComponent(String(w.location.hash||"").replace(/^#/,""))}catch(e){}` +
  `h.className+=" js";h.setAttribute("data-atual",t.call(P,i)?i:t.call(T,i)?T[i]:${JSON.stringify(ID_INICIO)});` +
  `if(w.addEventListener)w.addEventListener("load",function(){if(!w.__jcUnico)h.className=h.className.replace(/(^|\\s)js(?=\\s|$)/,"$1")})` +
  `})(window,document);`;

/* ───────────────────────── 5. Montar o arquivo ───────────────────────── */
const head = inicial.d.head;
const meta = (nome) => { const m = head.querySelector(`meta[name="${nome}"]`); return m ? m.getAttribute("content") : ""; };
const icone = head.querySelector('link[rel~="icon"][href]');
const attrs = (el, extra) => [...el.attributes].map((a) => ` ${a.name}="${escAttr(a.value)}"`).join("") + (extra || "");
const hoje = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
const nomeDoSite = (dadosDoSite.marca && (dadosDoSite.marca.nomeLogo || dadosDoSite.marca.nome)) || inicial.titulo;

const partes = [];
partes.push("<!DOCTYPE html>");
partes.push(`<html lang="${escAttr(inicial.d.documentElement.getAttribute("lang") || "pt-BR")}">`);
partes.push("<head>");
partes.push('<meta charset="UTF-8">');
partes.push(`<!--
  ${nomeDoSite} — o site inteiro em um único arquivo (gerado em ${hoje}).

  PARA VER: abra este arquivo em qualquer navegador (Chrome, Safari, Edge, Firefox). Funciona sem internet.
  NÃO EDITE AQUI: este arquivo é refeito a partir das páginas normais do site.
  Para atualizar, altere as páginas normais e rode:  node tools/arquivo-unico/gerar.js
  Não é o arquivo para publicar: o site que vai para o ar são as páginas normais.
-->`);
partes.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
partes.push(`<title>${escTexto(inicial.titulo)}</title>`);
if (meta("description")) partes.push(`<meta name="description" content="${escAttr(meta("description"))}">`);
partes.push('<meta name="robots" content="noindex, nofollow">');
if (meta("theme-color")) partes.push(`<meta name="theme-color" content="${escAttr(meta("theme-color"))}">`);
if (icone && ehLocal(icone.getAttribute("href"))) {
  partes.push(`<link rel="icon"${icone.getAttribute("type") ? ` type="${escAttr(icone.getAttribute("type"))}"` : ""} href="${embutir(icone.getAttribute("href"), "", "ícone da aba").uri}">`);
}
partes.push(`<script>${scriptDoHead}</script>`);
partes.push("<style>");
partes.push(cssSeguro(css.trim()));
partes.push(cssSeguro(cssExtras.trim()));
partes.push("</style>");
partes.push("</head>");
partes.push(`<body${attrs(inicial.d.body)}>`);
if (inicial.cabecalho) partes.push(inicial.cabecalho.outerHTML);
partes.push(`<main${attrs(inicial.main)}>`);
paginas.forEach((p) => {
  const classes = ["pagina"].concat(p.main.getAttribute("class") ? [p.main.getAttribute("class")] : []).join(" ");
  partes.push(`\n<!-- ===== página: ${p.arquivo} ===== -->`);
  partes.push(`<div class="${escAttr(classes)}" id="${p.id}" data-pagina="${p.id}" data-titulo="${escAttr(p.titulo)}">`);
  partes.push(p.main.innerHTML.trim());
  partes.push("</div>");
});
partes.push("</main>");
if (inicial.rodape) partes.push(inicial.rodape.outerHTML);
blocosDeScript.forEach(([rel, codigo]) => partes.push(`<script>/* ---- ${rel} ---- */\n${scriptSeguro(codigo.trim())}\n</script>`));
partes.push("</body>");
partes.push("</html>");
const htmlFinal = partes.join("\n") + "\n";

/* ───────────────────────── 6. Conferir antes de gravar ───────────────────────── */
async function conferir(html) {
  const falhas = [];
  const exigir = (condicao, msg) => { if (!condicao && !falhas.includes(msg)) falhas.push(msg); };

  // A) Como arquivo "parado", sem JavaScript: tudo precisa estar lá e apontar para dentro do arquivo
  const d0 = new JSDOM(html).window.document;
  const ids = [...d0.querySelectorAll("[id]")].map((e) => e.id);
  exigir(new Set(ids).size === ids.length, "há ids repetidos: " + [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))].join(", "));
  paginas.forEach((p) => {
    const el = d0.querySelector(`[data-pagina="${p.id}"]`);
    exigir(el && el.id === p.id && el.textContent.trim().length > 200, `a página ${p.arquivo} não entrou no arquivo`);
  });
  d0.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    if (href.startsWith("#")) exigir(href.length > 1 && d0.getElementById(decodeURIComponent(href.slice(1))), `link sem destino dentro do arquivo: ${href}`);
    else exigir(/^(?:https?:|mailto:|tel:|sms:|whatsapp:)/i.test(href), `link que depende de outro arquivo: ${href}`);
  });
  d0.querySelectorAll("img").forEach((img) => exigir((img.getAttribute("src") || "").startsWith("data:"), `imagem não embutida: ${(img.getAttribute("src") || "").slice(0, 60)}`));
  exigir(!d0.querySelector('script[src], link[rel~="stylesheet"], link[rel~="manifest"], [srcset]'), "sobrou referência a arquivo externo (script, CSS, manifest ou srcset)");
  const cssTodo = [...d0.querySelectorAll("style")].map((s) => s.textContent).join("\n") + [...d0.querySelectorAll("[style]")].map((e) => e.getAttribute("style")).join("\n");
  (cssTodo.match(/url\(\s*(?!["']?(?:data:|#))[^)]{0,60}/gi) || []).forEach((u) => exigir(false, `o CSS ainda busca um arquivo: ${u}`));
  exigir(!/@import\b/i.test(cssTodo), "o CSS ainda tem @import");
  d0.querySelectorAll("label[for]").forEach((l) => exigir(d0.getElementById(l.getAttribute("for")), `rótulo sem campo: ${l.getAttribute("for")}`));

  // B) Com JavaScript: abre, navega por todas as páginas, volta, usa o menu do celular e o formulário
  const erros = [];
  const consoleVirtual = new VirtualConsole();
  consoleVirtual.on("jsdomError", (e) => { const m = String((e && e.message) || e); if (!/not implemented/i.test(m)) erros.push(m); });
  consoleVirtual.on("error", (m) => erros.push("console.error: " + String(m)));
  const dom = new JSDOM(html, { url: "file:///previa/index.html", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: consoleVirtual });
  const w = dom.window, d = w.document, h = d.documentElement;
  await pausa(40);                                              // deixa o evento "load" acontecer
  const naTela = () => h.getAttribute("data-atual");
  exigir(h.classList.contains("js") && w.__jcUnico === 1, "a navegação não ligou");
  exigir(naTela() === ID_INICIO && d.title === inicial.titulo, "o arquivo não abre na página inicial");
  d.querySelectorAll("a[href]").forEach((a) => exigir(!/\.html(?:#|$)/i.test(a.getAttribute("href")), `com JavaScript sobrou link para arquivo: ${a.getAttribute("href")}`));
  d.querySelectorAll("img").forEach((img) => exigir((img.getAttribute("src") || "").startsWith("data:"), `com JavaScript há imagem não embutida: ${(img.getAttribute("src") || "").slice(0, 60)}`));
  exigir(d.querySelectorAll("#site-header a.nav-link").length >= Math.min(2, paginas.length), "o menu do cabeçalho não foi montado");
  if (falhas.length) {                                          // sem o básico, não adianta testar os cliques
    erros.forEach((e) => exigir(false, "erro de script: " + e.slice(0, 200)));
    w.close();
    return falhas;
  }

  for (const p of paginas) {                                    // um clique para cada página
    const link = d.querySelector(`#site-header a[href="#${p.id}"], #site-footer a[href="#${p.id}"], main a[href="#${p.id}"]`);
    exigir(link, `nenhum link leva à página ${p.arquivo}`);
    if (!link) continue;
    link.click();
    await pausa(5);
    exigir(naTela() === p.id, `o clique não abriu a página ${p.arquivo}`);
    exigir(d.title === p.titulo, `o título da aba não mudou em ${p.arquivo}`);
    exigir(w.location.hash === "#" + p.id, `o endereço não mudou em ${p.arquivo}`);
    const noMenu = d.querySelector(`#site-header a.nav-link[href="#${p.id}"]`);
    if (noMenu) exigir(noMenu.classList.contains("is-active") && d.querySelectorAll("#site-header a.nav-link.is-active").length === 1, `o menu não marca a página ${p.arquivo}`);
  }
  for (const [id, pagina] of Object.entries(trechos)) {         // links para trechos de outras páginas
    const link = d.querySelector(`a[href="#${id}"]`);
    if (!link) continue;
    link.click();
    await pausa(5);
    exigir(naTela() === pagina, `o link para #${id} não abriu a página certa`);
  }
  const ida = d.querySelector(`a[href="#${paginas[0].id}"]`), volta = paginas[1] && d.querySelector(`a[href="#${paginas[1].id}"]`);
  if (ida && volta) {                                           // botão Voltar
    ida.click(); await pausa(5);
    volta.click(); await pausa(5);
    w.history.back(); await pausa(40);
    exigir(naTela() === paginas[0].id, "o botão Voltar não volta para a página anterior");
  }
  const botaoMenu = d.getElementById("nav-toggle"), menu = d.getElementById("mobile-menu");
  if (botaoMenu && menu) {                                      // menu do celular
    botaoMenu.click();
    exigir(!menu.hidden, "o menu do celular não abre");
    const item = [...menu.querySelectorAll('a.m-link[href^="#"]')].find((a) => idsDePaginas[a.getAttribute("href").slice(1)] && a.getAttribute("href") !== "#" + naTela());
    if (item) { item.click(); await pausa(5); exigir(menu.hidden && "#" + naTela() === item.getAttribute("href"), "o menu do celular não troca de página ou não fecha"); }
  }
  const form = d.querySelector("form");                         // formulário → WhatsApp
  if (form && form.elements.nome && whatsapp) {
    let aberto = "";
    w.open = (u) => { aberto = String(u); return null; };
    form.elements.nome.value = "Maria Teste";
    form.dispatchEvent(new w.Event("submit", { cancelable: true, bubbles: true }));
    exigir(aberto.startsWith(whatsapp) && aberto.includes("Maria%20Teste"), "o formulário não abre o WhatsApp com a mensagem");
  }
  await pausa(20);
  erros.forEach((e) => exigir(false, "erro de script: " + e.slice(0, 200)));
  w.close();
  return falhas;
}

conferir(htmlFinal).then((falhas) => {
  if (falhas.length) {
    console.error("\n❌ O arquivo único NÃO foi gravado, porque a conferência encontrou problemas:");
    falhas.slice(0, 25).forEach((f) => console.error("   - " + f));
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
  const provisorio = SAIDA + ".novo";
  fs.writeFileSync(provisorio, htmlFinal, "utf8");
  fs.renameSync(provisorio, SAIDA);

  const mb = (n) => (n / 1048576).toFixed(2).replace(".", ",") + " MB";
  const todos = [...embutidos.values()];
  const fontes = todos.filter((r) => /\.woff2?$/i.test(r.rel)), imagens = todos.filter((r) => !/\.woff2?$/i.test(r.rel));
  console.log(`✅ Arquivo único pronto: ${path.relative(RAIZ, SAIDA) || SAIDA}`);
  console.log(`   ${paginas.length} páginas (${paginas.map((p) => p.id).join(", ")})`);
  console.log(`   ${mb(Buffer.byteLength(htmlFinal))} · ${imagens.length} imagens (${mb(imagens.reduce((s, r) => s + r.bytes, 0))}) e ` +
              `${fontes.length} fontes (${mb(fontes.reduce((s, f) => s + f.bytes, 0))}) embutidas`);
  console.log("   conferido: links, imagens, navegação entre as páginas, botão Voltar, menu do celular e formulário");
  if (Object.keys(renomeados).length) console.log("   ids renomeados para não repetir: " + Object.entries(renomeados).map(([a, b]) => `${a} → #${b}`).join(", "));
  avisos.forEach((a) => console.log("   ⚠ " + a));
}).catch((e) => parar("A conferência falhou: " + (e && e.stack || e)));
