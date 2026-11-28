/* =========================================================
   VÍDEOS SEMPRE EM DIA  —  endereço no site:  /api/videos
   ---------------------------------------------------------
   No site publicado na Vercel, este programa roda no servidor da
   hospedagem. Ele lê a lista pública (o “feed”) de cada canal no
   YouTube e devolve os vídeos mais recentes; as páginas trocam os
   cartões sozinhas (assets/app.js).

   A Vercel guarda a resposta por meia hora. Assim o YouTube é
   consultado no máximo duas vezes por hora, e não a cada visita.

   Se o YouTube não responder, nada quebra: o site continua mostrando
   a última lista que conhece (a cópia de assets/videos-data.js).

   No computador, na pasta do site:
     node api/videos.js                  mostra a lista deste momento
     python3 tools/atualizar-videos.py   grava a cópia do site (lista + capas)
     node tools/testar-videos.js         confere este programa

   ✏️ O QUE DÁ PARA AJUSTAR AQUI
     CANAIS ........... os canais e quantos vídeos trazer de cada um
     NOMES_PROPRIOS ... palavras que continuam com inicial maiúscula
   ========================================================= */
"use strict";

/* "id" é o código do canal no YouTube (começa com UC e não muda, mesmo que o @ mude).
   Para descobrir: abra o canal > “mais” > Compartilhar canal > Copiar ID do canal.
   "videos" = quantos vídeos longos trazer (o 1º vira o destaque); "curtos" = quantos vídeos curtos (Shorts). */
const CANAIS = {
  pastor: { nome: "Pr. Diego Cotrim", arroba: "PastorDiegoCotrim", id: "UCcjlU3DRIy7b6eIdBlZauAg", videos: 10, curtos: 6 },
  pastora: { nome: "Pra. Carolina Cotrim", arroba: "Pastoracarolinacotrim", id: "UCuU0J66L69_BL5B9leXfZsw", videos: 0, curtos: 6 },
};

/* Os títulos no YouTube costumam vir TODOS EM MAIÚSCULAS. No site eles aparecem com maiúscula
   só no começo da frase, para facilitar a leitura. Estas palavras mantêm a inicial maiúscula: */
const NOMES_PROPRIOS = ["Deus", "Jesus", "Cristo", "Senhor", "Espírito Santo", "Pai Celestial", "Bíblia", "Maria", "Marta", "Davi",
  "Moisés", "Israel", "Sião", "Abraão", "José", "Pedro", "Paulo", "João", "Elias", "Jó", "Noé", "Diego Cotrim",
  "Carolina Cotrim", "Brasil", "São Paulo", "Jardim Cristão"];

/* Por quanto tempo a resposta vale (em segundos) */
const VALE_NA_VERCEL = 1800;      // a hospedagem só consulta o YouTube de novo depois de meia hora
const VALE_NO_NAVEGADOR = 300;    // o navegador de quem visita não pergunta de novo antes de 5 minutos
const VALE_NA_MEMORIA = 300;      // pedidos seguidos ao programa reaproveitam a mesma lista por 5 minutos

/* O YouTube publica uma lista (feed) para cada canal: "UULF…" traz só os vídeos longos e
   "UUSH…" só os vídeos curtos, sempre do mais novo para o mais antigo (até 15 de cada). */
const FEED = "https://www.youtube.com/feeds/videos.xml?playlist_id=";
const CODIGO_DE_VIDEO = /^[A-Za-z0-9_-]{11}$/;

// ───────────────────────── Títulos ─────────────────────────
const EMOJIS = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u200d\ufe0f\u2190-\u21ff\u2b00-\u2bff]+/gu;
const REFERENCIA = /^(?:[1-3]\s?)?[A-Za-zÀ-ÿ]+(?:\s[A-Za-zÀ-ÿ]+)?\s\d{1,3}[:.]\d{1,3}(?:[-–]\d{1,3})?\.?$/;

/* Devolve { titulo, referencia }. Não muda as palavras: só tira enfeites (emojis, #hashtags,
   o que vem depois de "|") e ajusta maiúsculas/minúsculas. */
function arrumarTitulo(original) {
  let t = String(original || "").replace(EMOJIS, " ").replace(/#[\p{L}\p{N}_]+/gu, " ");
  const partes = t.split("|").map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!partes.length) return { titulo: "", referencia: "" };
  // depois de "|" vem a referência bíblica (fica, ao lado do título) ou o nome do canal / um subtítulo (sai)
  let referencia = "";
  if (partes.length > 1) {
    const ultima = partes[partes.length - 1].replace(/^[ .]+|[ .]+$/g, "");
    if (REFERENCIA.test(ultima)) referencia = ultima.includes(":") ? ultima : ultima.replace(".", ":");
  }
  t = partes[0];
  const letras = Array.from(t).filter((c) => /\p{L}/u.test(c));
  const palavras = (t.match(/[A-Za-zÀ-ÿ]+/g) || []).filter((p) => p.length > 3);
  const maiuscula = (c) => /\p{Lu}/u.test(c);
  const tudoMaiusculo = letras.length > 0 && letras.filter(maiuscula).length / letras.length > 0.7;
  const cadaPalavra = palavras.length >= 3 && palavras.filter((p) => maiuscula(p[0])).length / palavras.length > 0.6;
  if (tudoMaiusculo || cadaPalavra) {          // "DEUS VAI…" ou "Deus Vai Te…": maiúscula só no começo da frase
    t = t.toLowerCase().replace(/(^|[.!?…]\s+)([a-zà-ÿ])/g, (tudo, antes, letra) => antes + letra.toUpperCase());
    for (const nome of NOMES_PROPRIOS.slice().sort((a, b) => b.length - a.length)) {
      const escrito = nome.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      t = t.replace(new RegExp("(?<![a-zà-ÿA-ZÀ-Ý])" + escrito + "(?![a-zà-ÿ])", "g"), () => nome);
    }
  }
  return { titulo: t, referencia };
}

function pareceSoData(titulo) {
  return /^\d{1,2} de [a-zç]+ de \d{4}$/.test(String(titulo).trim().toLowerCase());
}

// ───────────────────────── YouTube ─────────────────────────
const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function semEntidades(texto) {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tudo, nome) => {
    if (nome[0] !== "#") return Object.prototype.hasOwnProperty.call(ENTIDADES, nome.toLowerCase()) ? ENTIDADES[nome.toLowerCase()] : tudo;
    const numero = /^#x/i.test(nome) ? parseInt(nome.slice(2), 16) : parseInt(nome.slice(1), 10);
    try { return String.fromCodePoint(numero); } catch (erro) { return tudo; }
  });
}

/* Lê o feed do YouTube: devolve [{ id, original, publicado }], na ordem em que o YouTube manda. */
function lerFeed(xml) {
  if (!/<feed[\s>]/.test(xml)) throw new Error("a resposta do YouTube não é uma lista de vídeos");
  const entradas = [];
  for (const trecho of xml.split(/<entry>/).slice(1)) {
    const id = (trecho.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
    const titulo = (trecho.match(/<title>([^<]*)<\/title>/) || [])[1];
    const publicado = (trecho.match(/<published>([^<]+)<\/published>/) || [])[1];
    if (id && CODIGO_DE_VIDEO.test(id) && titulo) entradas.push({ id, original: semEntidades(titulo).trim(), publicado: publicado || "" });
  }
  return entradas;
}

/* Dia da publicação em São Paulo (AAAA-MM-DD), ou "" se não der para saber. */
function dataEmSaoPaulo(iso) {
  const quando = new Date(iso);
  if (!iso || isNaN(quando.getTime())) return "";
  try {
    const p = {};
    for (const parte of new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(quando)) p[parte.type] = parte.value;
    if (p.year && p.month && p.day) return p.year + "-" + p.month + "-" + p.day;
  } catch (erro) { /* cai na conta abaixo */ }
  return new Date(quando.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);   // São Paulo fica 3 horas atrás do horário universal
}

async function baixar(url, limiteMs) {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), limiteMs);
  try {
    const resposta = await fetch(url, { signal: controle.signal, headers: { "Accept": "application/atom+xml, application/xml, text/xml", "Accept-Language": "pt-BR,pt;q=0.9" } });
    if (!resposta.ok) throw new Error("o YouTube respondeu " + resposta.status);
    return await resposta.text();
  } catch (erro) {
    throw new Error(erro && erro.name === "AbortError" ? "o YouTube demorou demais para responder" : String((erro && erro.message) || erro));
  } finally {
    clearTimeout(relogio);
  }
}

/* Monta uma lista (vídeos longos ou curtos) a partir do feed. Devolve null se não conseguir. */
async function lerLista(lista, quantos, curtos, opcoes, avisos, nome) {
  let motivo = "";
  for (let tentativa = 0; tentativa < opcoes.tentativas; tentativa++) {
    try {
      const itens = [];
      for (const entrada of lerFeed(await baixar(FEED + lista, opcoes.limiteMs))) {
        if (itens.length >= quantos) break;
        const { titulo, referencia } = arrumarTitulo(entrada.original);
        if (!titulo || (curtos && pareceSoData(titulo))) continue;
        const item = { id: entrada.id, titulo, tituloOriginal: entrada.original };
        if (!curtos) item.data = dataEmSaoPaulo(entrada.publicado);
        if (referencia) item.referencia = referencia;
        itens.push(item);
      }
      if (itens.length) return itens;
      motivo = "a lista do YouTube veio vazia";
    } catch (erro) {
      motivo = String((erro && erro.message) || erro);
    }
  }
  avisos.push(nome + ": " + motivo);
  return null;
}

/* A lista completa, no mesmo formato de assets/videos-data.js (sem as capas e sem a duração,
   que o feed não informa). Uma lista que não pôde ser lida vem como null. */
async function montar(opcoes) {
  opcoes = Object.assign({ tentativas: 2, limiteMs: 3000 }, opcoes);
  const resultado = { geradoEm: new Date().toISOString(), avisos: [] };
  const tarefas = [];
  for (const [chave, canal] of Object.entries(CANAIS)) {
    const resto = canal.id.slice(2);                       // "UC…" sem o "UC"
    const bloco = { nome: canal.nome, canal: "https://www.youtube.com/@" + canal.arroba, listaDeVideos: "UULF" + resto, videos: [], shorts: [] };
    resultado[chave] = bloco;
    if (canal.videos) tarefas.push(lerLista("UULF" + resto, canal.videos, false, opcoes, resultado.avisos, chave + ".videos").then((l) => { bloco.videos = l; }));
    if (canal.curtos) tarefas.push(lerLista("UUSH" + resto, canal.curtos, true, opcoes, resultado.avisos, chave + ".shorts").then((l) => { bloco.shorts = l; }));
  }
  await Promise.all(tarefas);
  return resultado;
}

/* Quantas listas foram pedidas e quantas vieram */
function conferir(dados) {
  let pedidas = 0, lidas = 0;
  for (const [chave, canal] of Object.entries(CANAIS)) {
    if (canal.videos) { pedidas++; if (dados[chave] && dados[chave].videos) lidas++; }
    if (canal.curtos) { pedidas++; if (dados[chave] && dados[chave].shorts) lidas++; }
  }
  return { pedidas, lidas };
}

// ───────────────────────── Resposta do endereço /api/videos ─────────────────────────
/* Uma lista completa fica na memória do programa por alguns minutos. Assim, mesmo que cheguem muitos
   pedidos em seguida (por exemplo, com endereços diferentes só para escapar da memória da Vercel),
   o YouTube não é consultado de novo a cada um. */
let naMemoria = null;                                        // { ate, dados }
async function montarComMemoria() {
  if (naMemoria && naMemoria.ate > Date.now()) return naMemoria.dados;
  const dados = await montar();
  const placar = conferir(dados);
  if (placar.lidas === placar.pedidas) naMemoria = { ate: Date.now() + VALE_NA_MEMORIA * 1000, dados };
  return dados;
}

async function responder(req, res) {
  const metodo = req.method || "GET";
  if (metodo !== "GET" && metodo !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    res.setHeader("Cache-Control", "no-store");
    res.end();
    return;
  }
  let dados = null, placar = { pedidas: 1, lidas: 0 };
  try { dados = await montarComMemoria(); placar = conferir(dados); } catch (erro) { dados = null; }
  let corpo, validade;
  if (dados && placar.lidas === placar.pedidas) {            // tudo certo: vale por meia hora
    corpo = dados;
    validade = "public, max-age=" + VALE_NO_NAVEGADOR + ", s-maxage=" + VALE_NA_VERCEL + ", stale-if-error=86400";
  } else if (dados && placar.lidas > 0) {                    // veio só uma parte: tenta de novo em 5 minutos
    corpo = dados;
    validade = "public, max-age=60, s-maxage=300";
  } else {                                                   // o YouTube não respondeu: o site segue com a lista que já tem
    corpo = { erro: "O YouTube não respondeu agora.", avisos: dados ? dados.avisos : [] };
    validade = "no-store";
  }
  res.statusCode = corpo.erro ? 503 : 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", validade);
  /* a lista é pública (são os vídeos dos canais): pode ser lida também quando o site aparece
     dentro de uma moldura isolada, como nas prévias */
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.end(metodo === "HEAD" ? undefined : JSON.stringify(corpo));
}

module.exports = responder;
/* para as ferramentas da pasta tools/ (os nomes abaixo não interferem no funcionamento na Vercel) */
Object.assign(responder, { CANAIS, NOMES_PROPRIOS, arrumarTitulo, pareceSoData, lerFeed, dataEmSaoPaulo, montar, conferir, esquecer() { naMemoria = null; } });

/* Rodado direto no computador:  node api/videos.js  → mostra a lista deste momento */
if (require.main === module) {
  montar({ tentativas: 3, limiteMs: 20000 }).then((dados) => {
    const placar = conferir(dados);
    process.stdout.write(JSON.stringify(dados, null, 2) + "\n");
    for (const aviso of dados.avisos) process.stderr.write("⚠ " + aviso + "\n");
    process.exitCode = placar.lidas === placar.pedidas ? 0 : 1;
  });
}
