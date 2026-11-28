/* =========================================================
   TESTEMUNHOS SEMPRE EM DIA  —  endereço no site:  /api/testemunhos
   Lê a lista pública (feed) de UMA playlist do YouTube e devolve os vídeos, do mais novo
   para o mais antigo. Para publicar um testemunho novo, basta colocar o vídeo na playlist.

   ✏️ Troque PLAYLIST pelo código da playlist (começa com PL…), ou crie na Vercel a variável
      de ambiente TESTEMUNHOS_PLAYLIST. Sem código, a página mostra só a lista de
      assets/testemunhos-data.js.
   ========================================================= */
"use strict";
const PLAYLIST = process.env.TESTEMUNHOS_PLAYLIST || "";
const FEED = "https://www.youtube.com/feeds/videos.xml?playlist_id=";
const MAX = 24;

function decodificar(t) {
  return String(t).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
}
/* Lê o XML do feed sem biblioteca: só precisamos do código, do título e da data de cada vídeo */
function lerFeed(xml) {
  const saida = [];
  for (const m of String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const id = (/<yt:videoId>([A-Za-z0-9_-]{11})<\/yt:videoId>/.exec(m[1]) || [])[1];
    const titulo = decodificar(((/<title>([\s\S]*?)<\/title>/.exec(m[1]) || [])[1] || "").trim());
    const data = ((/<published>(\d{4}-\d\d-\d\d)/.exec(m[1]) || [])[1]) || "";
    if (id && titulo) saida.push({ id, titulo: titulo.slice(0, 200), data });
  }
  return saida.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0)).slice(0, MAX);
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
  if (!/^[A-Za-z0-9_-]{10,60}$/.test(PLAYLIST)) { res.statusCode = 200; fim({ videos: [], aviso: "sem playlist" }); return; }
  try {
    const r = await fetch(FEED + encodeURIComponent(PLAYLIST), { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error("YouTube respondeu " + r.status);
    res.statusCode = 200; fim({ geradoEm: new Date().toISOString(), videos: lerFeed(await r.text()) });
  } catch (erro) {
    res.statusCode = 200; res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    fim({ videos: [], aviso: String(erro && erro.message || erro) });
  }
}
module.exports = responder;
module.exports.lerFeed = lerFeed;
if (require.main === module) { fetch(FEED + PLAYLIST).then((r) => r.text()).then((x) => console.log(JSON.stringify(lerFeed(x), null, 2))).catch((e) => console.error(e.message)); }
