/* =========================================================
   TESTEMUNHOS SEMPRE EM DIA  —  endereço no site:  /api/testemunhos
   Funciona como a aba Mensagens: os vídeos entram sozinhos, sem ninguém editar o site.

   De onde vêm, nesta ordem:
     1. a playlist do YouTube escolhida (variável TESTEMUNHOS_PLAYLIST na Vercel ou a
        constante PLAYLIST aqui embaixo) — é o jeito mais organizado;
     2. sem playlist, os canais dos pastores: entram os vídeos cujo TÍTULO fala de
        testemunho ou depoimento (ex.: “Testemunho: Deus mudou a minha história”).
        A lista do YouTube traz os 15 vídeos mais novos de cada canal, então vídeo
        antigo é melhor guardar na playlist.

   Sem nada disso, o site mostra a lista de reserva de assets/testemunhos-data.js.
   ========================================================= */
"use strict";
const PLAYLIST = process.env.TESTEMUNHOS_PLAYLIST || "";
const FEED_PLAYLIST = "https://www.youtube.com/feeds/videos.xml?playlist_id=";
const FEED_CANAL = "https://www.youtube.com/feeds/videos.xml?channel_id=";
/* canais do Pr. Diego e da Pra. Carolina (os mesmos de api/videos.js) */
const CANAIS = ["UCcjlU3DRIy7b6eIdBlZauAg", "UCuU0J66L69_BL5B9leXfZsw"];
const MAX = 24;

function decodificar(t) {
  return String(t).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
}
/* Um título vira testemunho quando fala de testemunho ou depoimento. */
function pareceTestemunho(titulo) {
  return /testemunh|depoiment/i.test(String(titulo || ""));
}
/* Lê o XML do feed sem biblioteca: só precisamos do código, do título e da data de cada vídeo */
function lerFeed(xml, filtro) {
  const texto = String(xml);
  if (!/<entry[\s>]/.test(texto) && !/<feed[\s>]/.test(texto)) throw new Error("a resposta não é a lista do YouTube");
  const saida = [];
  for (const m of texto.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const id = (/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/.exec(m[1]) || [])[1];
    const titulo = decodificar(((/<title>([\s\S]*?)<\/title>/.exec(m[1]) || [])[1] || "").trim());
    const data = ((/<published>(\d{4}-\d\d-\d\d)/.exec(m[1]) || [])[1]) || "";
    if (!id || !titulo) continue;
    if (filtro && !filtro(titulo)) continue;
    saida.push({ id, titulo: titulo.slice(0, 200), data });
  }
  return saida.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0)).slice(0, MAX);
}

async function pegar(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error("YouTube respondeu " + r.status);
  return r.text();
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
  const fim = (corpo) => res.end(metodo === "HEAD" ? undefined : JSON.stringify(corpo));
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400");

  const avisos = [];
  try {
    /* 1ª escolha: a playlist escolhida */
    if (/^[A-Za-z0-9_-]{10,60}$/.test(PLAYLIST)) {
      const videos = lerFeed(await pegar(FEED_PLAYLIST + encodeURIComponent(PLAYLIST)));
      res.statusCode = 200;
      fim({ geradoEm: new Date().toISOString(), origem: "playlist", videos, avisos });
      return;
    }
    /* 2ª escolha: os canais, filtrando pelo título */
    const respostas = await Promise.allSettled(CANAIS.map((c) => pegar(FEED_CANAL + c)));
    let videos = [];
    respostas.forEach((r, i) => {
      if (r.status === "fulfilled") {
        try { videos = videos.concat(lerFeed(r.value, pareceTestemunho)); }
        catch (erro) { avisos.push("canal " + (i + 1) + ": " + erro.message); }
      } else {
        avisos.push("canal " + (i + 1) + ": " + (r.reason && r.reason.message || r.reason));
      }
    });
    videos.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
    res.statusCode = 200;
    fim({ geradoEm: new Date().toISOString(), origem: "canais", videos: videos.slice(0, MAX), avisos });
  } catch (erro) {
    res.statusCode = 200;
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    fim({ videos: [], avisos: avisos.concat(String(erro && erro.message || erro)) });
  }
}

module.exports = responder;
module.exports.lerFeed = lerFeed;
module.exports.pareceTestemunho = pareceTestemunho;
module.exports.CANAIS = CANAIS;
if (require.main === module) {
  const url = /^[A-Za-z0-9_-]{10,60}$/.test(PLAYLIST) ? FEED_PLAYLIST + PLAYLIST : FEED_CANAL + CANAIS[0];
  fetch(url).then((r) => r.text()).then((x) => console.log(JSON.stringify(lerFeed(x, PLAYLIST ? null : pareceTestemunho), null, 2))).catch((e) => console.error(e.message));
}
