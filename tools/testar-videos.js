/* Confere o programa que mantém os vídeos em dia (api/videos.js) e as regras das capas (vercel.json).
   Uso (na pasta do site):
     node tools/testar-videos.js             testa sem internet: respostas de mentira fazem o papel do YouTube
     node tools/testar-videos.js --ao-vivo   testa também com o YouTube de verdade (precisa de internet)
   Não precisa instalar nada além do Node.js (versão 18 ou mais nova). */
"use strict";
const fs = require("fs");
const path = require("path");
const RAIZ = path.resolve(__dirname, "..");            // pasta do site (a que contém a pasta tools)
const videos = require(path.join(RAIZ, "api", "videos.js"));
const testemunhos = require(path.join(RAIZ, "api", "testemunhos.js"));
const AO_VIVO = process.argv.includes("--ao-vivo");

let falhas = 0;
function confere(certo, nome) {
  if (certo) console.log("   ok — " + nome);
  else { console.log("   FALHOU — " + nome); falhas++; }
}
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ───────────── respostas de mentira no lugar do YouTube ─────────────
function feed(quantos, prefixo, titulos) {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">\n <title>Videos</title>\n';
  for (let i = 0; i < quantos; i++) {
    const id = (prefixo + "_________").slice(0, 9) + String(i).padStart(2, "0");
    const titulo = (titulos && titulos[i]) || "MENSAGEM NÚMERO " + (i + 1) + " | Salmo " + (i + 1) + ":1";
    xml += " <entry>\n  <id>yt:video:" + id + "</id>\n  <yt:videoId>" + id + "</yt:videoId>\n  <title>" + titulo + "</title>\n" +
      "  <published>2031-03-" + String(28 - i).padStart(2, "0") + "T22:00:05+00:00</published>\n  <media:group>\n   <media:title>" + titulo + "</media:title>\n  </media:group>\n </entry>\n";
  }
  return xml + "</feed>\n";
}
/* troca o fetch do Node por um de mentira; devolve os endereços pedidos */
function youtubeDeMentira(responder) {
  const pedidos = [];
  global.fetch = (url, opcoes) => {
    pedidos.push(String(url));
    return new Promise((resolve, reject) => {
      const r = responder(String(url));
      if (r === "mudo") {                              // nunca responde: só termina quando o programa desiste
        opcoes.signal.addEventListener("abort", () => reject(Object.assign(new Error("abortado"), { name: "AbortError" })));
      } else if (r instanceof Error) reject(r);
      else resolve(new Response(r.corpo, { status: r.status || 200 }));
    });
  };
  return pedidos;
}
function chamar(metodo, semEsquecer) {
  if (!semEsquecer) videos.esquecer();                 // cada teste começa sem nada na memória do programa
  return new Promise((resolve) => {
    const cabecalhos = {};
    const res = { statusCode: 200, setHeader(n, v) { cabecalhos[n.toLowerCase()] = String(v); }, end(corpo) { resolve({ status: this.statusCode, cabecalhos, corpo }); } };
    videos({ method: metodo || "GET", url: "/api/videos", headers: {} }, res);
  });
}
const longos = (url) => /playlist_id=UULF/.test(url), curtosDe = (url) => /playlist_id=UUSH/.test(url);

(async () => {
  const fetchDeVerdade = global.fetch;

  console.log("▶ títulos");
  const casos = [
    ["A PRESENÇA QUE TRANSFORMA DESTINOS!", "A presença que transforma destinos!", ""],
    ["JESUS VAI QUEBRAR O QUE TE MANTÉM PRESO! | A Mulher Encurvada – Lucas 13", "Jesus vai quebrar o que te mantém preso!", ""],
    ["DEUS VAI À SUA FRENTE E ABRIRÁ O CAMINHO! | Miqueias 2:13", "Deus vai à sua frente e abrirá o caminho!", "Miqueias 2:13"],
    ["A FÉ DE ABRAÃO E O ESPÍRITO SANTO EM SÃO PAULO | Gênesis 12.1-3", "A fé de Abraão e o Espírito Santo em São Paulo", "Gênesis 12:1-3"],
    ["VOCÊ NÃO VAI SOFRER MAIS POR AMOR | Pastor Diego Cotrim ", "Você não vai sofrer mais por amor", ""],
    ["🔥 DEUS VAI TE HONRAR 🔥 #shorts #fé", "Deus vai te honrar", ""],
    ["Deus Vai Te Honrar Em Público | Pr. Diego Cotrim", "Deus vai te honrar em público", ""],
    ["Quando Deus fala, tudo muda", "Quando Deus fala, tudo muda", ""],
    ["NÃO PARE. DEUS VAI TE ABENÇOAR! e você?", "Não pare. Deus vai te abençoar! E você?", ""],
    ["| | |", "", ""],
  ];
  for (const [original, titulo, referencia] of casos) {
    const r = videos.arrumarTitulo(original);
    confere(r.titulo === titulo && r.referencia === referencia, "“" + original.trim() + "” → “" + r.titulo + "”" + (r.referencia ? " (" + r.referencia + ")" : ""));
  }
  confere(videos.pareceSoData("12 de novembro de 2026") && !videos.pareceSoData("Deus vai te honrar"), "título que é só uma data é reconhecido");

  console.log("▶ leitura da lista do YouTube");
  const lido = videos.lerFeed(feed(3, "LISTA", ["F&#201; &amp; ESPERAN&#xC7;A &quot;HOJE&quot; | Jo&#227;o 3:16", "SEGUNDO", "TERCEIRO"]));
  confere(lido.length === 3 && lido[0].id === "LISTA____00" && lido[0].original === 'FÉ & ESPERANÇA "HOJE" | João 3:16' && lido[0].publicado === "2031-03-28T22:00:05+00:00",
    "lê código, título (com acentos e símbolos) e data de cada vídeo");
  let recusou = false;
  try { videos.lerFeed("<html><body>Erro 404</body></html>"); } catch (erro) { recusou = true; }
  confere(recusou, "recusa uma resposta que não é a lista de vídeos");
  confere(videos.dataEmSaoPaulo("2026-11-23T22:25:13+00:00") === "2026-11-23" && videos.dataEmSaoPaulo("2026-10-06T00:46:42+00:00") === "2026-10-05" && videos.dataEmSaoPaulo("") === "",
    "a data é a do dia em São Paulo (um vídeo publicado às 21h46 não vira “dia seguinte”)");

  console.log("▶ /api/videos com o YouTube respondendo");
  const querVideos = videos.CANAIS.pastor.videos, querCurtos = videos.CANAIS.pastora.curtos, querCurtosPastor = videos.CANAIS.pastor.curtos;
  let pedidos = youtubeDeMentira((url) => ({ corpo: feed(15, longos(url) ? "LONGO" : "CURTO") }));
  let r = await chamar();
  let d = JSON.parse(r.corpo);
  confere(r.status === 200 && /application\/json/.test(r.cabecalhos["content-type"]) && r.cabecalhos["access-control-allow-origin"] === "*", "responde 200 com a lista (que é pública)");
  confere(d.pastor.videos.length === querVideos && d.pastora.shorts.length === querCurtos && d.pastor.shorts.length === querCurtosPastor && igual(d.pastora.videos, []),
    "traz " + querVideos + " vídeos e " + querCurtosPastor + " curtos do pastor e " + querCurtos + " curtos da pastora (os mais recentes, na ordem)");
  confere(d.pastor.videos[0].id === "LONGO____00" && d.pastor.videos[0].titulo === "Mensagem número 1" && d.pastor.videos[0].referencia === "Salmo 1:1" && d.pastor.videos[0].data === "2031-03-28" && !("data" in d.pastora.shorts[0]),
    "cada vídeo vem com código, título arrumado, referência e data");
  confere(/s-maxage=1800/.test(r.cabecalhos["cache-control"]) && /max-age=300/.test(r.cabecalhos["cache-control"]), "a resposta vale meia hora na hospedagem e 5 minutos no navegador (" + r.cabecalhos["cache-control"] + ")");
  confere(pedidos.length === 3 && pedidos.every((u) => /^https:\/\/www\.youtube\.com\/feeds\/videos\.xml\?playlist_id=UU(LF|SH)[\w-]{22}$/.test(u)), "consulta só as listas públicas do YouTube (" + pedidos.length + " pedidos)");
  confere(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(d.geradoEm) && igual(d.avisos, []), "informa quando a lista foi gerada");
  const segundo = await chamar("GET", true);
  confere(pedidos.length === 3 && segundo.status === 200 && JSON.parse(segundo.corpo).geradoEm === d.geradoEm, "pedidos seguidos reaproveitam a mesma lista: o YouTube não é consultado de novo");

  console.log("▶ /api/videos com títulos que não servem");
  youtubeDeMentira((url) => ({ corpo: feed(15, "X", longos(url) ? ["| |", "BOM TÍTULO"] : ["12 de novembro de 2026", "#shorts", "CURTO BOM"]) }));
  d = JSON.parse((await chamar()).corpo);
  confere(d.pastor.videos[0].id === "X________01" && d.pastora.shorts[0].id === "X________02" && d.pastor.videos.length === querVideos && d.pastora.shorts.length === querCurtos,
    "pula vídeo sem título e curto cujo título é só uma data ou só #hashtag, e completa com os seguintes");

  console.log("▶ /api/videos com o YouTube falhando");
  pedidos = youtubeDeMentira((url) => (curtosDe(url) ? { status: 404, corpo: "não achei" } : { corpo: feed(15, "LONGO") }));
  r = await chamar(); d = JSON.parse(r.corpo);
  confere(r.status === 200 && d.pastor.videos.length === querVideos && d.pastora.shorts === null && d.pastor.shorts === null && d.avisos.length === 2, "uma lista falhou: entrega a outra e marca a que faltou como vazia (null)");
  confere(/s-maxage=300/.test(r.cabecalhos["cache-control"]) && pedidos.filter(curtosDe).length === 4, "nesse caso tenta a lista que falhou duas vezes e a resposta vale só 5 minutos");
  await chamar("GET", true);
  confere(pedidos.length === 10, "uma resposta incompleta não fica na memória: o pedido seguinte tenta de novo");
  youtubeDeMentira(() => ({ status: 500, corpo: "erro" }));
  r = await chamar(); d = JSON.parse(r.corpo);
  confere(r.status === 503 && r.cabecalhos["cache-control"] === "no-store" && d.erro && !d.pastor, "o YouTube fora do ar: responde 503, sem lista, e a resposta não é guardada");
  youtubeDeMentira(() => ({ corpo: "<html><body>Antes de continuar…</body></html>" }));
  confere((await chamar()).status === 503, "o YouTube manda uma página no lugar da lista: 503");
  youtubeDeMentira(() => new Error("sem rede"));
  confere((await chamar()).status === 503, "sem rede: 503");
  youtubeDeMentira(() => "mudo");
  const inicio = Date.now();
  d = await videos.montar({ tentativas: 1, limiteMs: 60 });
  confere(d.pastor.videos === null && d.pastora.shorts === null && Date.now() - inicio < 2000 && /demorou/.test(d.avisos.join(" ")), "o YouTube não responde: desiste no tempo combinado, sem travar");
  youtubeDeMentira(() => ({ corpo: feed(15, "LONGO") }));
  r = await chamar("POST");
  confere(r.status === 405, "só aceita leitura (GET): outro tipo de pedido recebe 405");
  global.fetch = fetchDeVerdade;

  console.log("▶ /api/testemunhos (a aba Testemunhos entrando sozinha, como a de Mensagens)");
  function chamarTestemunhos(metodo) {
    return new Promise((resolve) => {
      const cabecalhos = {};
      const res = { statusCode: 200, setHeader(n, v) { cabecalhos[n.toLowerCase()] = String(v); }, end(corpo) { resolve({ status: this.statusCode, cabecalhos, corpo }); } };
      testemunhos({ method: metodo || "GET", url: "/api/testemunhos", headers: {} }, res);
    });
  }
  let pedidosTest = youtubeDeMentira((url) => ({
    corpo: /channel_id=UCcjlU3DRIy7b6eIdBlZauAg/.test(url)
      ? feed(3, "CANAL", ["TESTEMUNHO: DEUS MUDOU A MINHA HISTÓRIA", "MENSAGEM DE DOMINGO", "DEPOIMENTO DE CURA &amp; PAZ"])
      : feed(1, "PRA", ["MENSAGEM DA PRA. CAROLINA"])
  }));
  let rt = await chamarTestemunhos();
  let dt = JSON.parse(rt.corpo);
  confere(dt.origem === "canais" && dt.videos.length === 2 && igual(dt.videos.map((v) => v.id), ["CANAL____00", "CANAL____02"]),
    "sem playlist, entram só os vídeos com “testemunho” ou “depoimento” no título (" + dt.videos.length + " de 3)");
  confere(dt.videos[0].titulo === "TESTEMUNHO: DEUS MUDOU A MINHA HISTÓRIA" && dt.videos[1].titulo === "DEPOIMENTO DE CURA & PAZ",
    "o título chega sem os códigos do YouTube (acentos e “&” certos)");
  confere(pedidosTest.length === 2 && pedidosTest.every((u) => /channel_id=UC/.test(u)), "consulta os dois canais dos pastores (" + pedidosTest.length + " pedidos)");

  youtubeDeMentira((url) => (/channel_id=UCcjlU3DRIy7b6eIdBlZauAg/.test(url) ? new Error("sem internet") : { corpo: feed(2, "PRA", ["TESTEMUNHO DA PRA. CAROLINA"]) }));
  rt = await chamarTestemunhos();
  dt = JSON.parse(rt.corpo);
  confere(dt.videos.length === 1 && dt.videos[0].id === "PRA______00" && dt.avisos.length === 1,
    "se um canal falhar, o outro continua e o site recebe os vídeos que deram certo");

  youtubeDeMentira(() => ({ corpo: "<html><body>Erro 404</body></html>" }));
  rt = await chamarTestemunhos();
  dt = JSON.parse(rt.corpo);
  confere(dt.videos.length === 0 && dt.avisos.length === 2, "se o YouTube responder algo que não é a lista, o site fica com a lista de reserva e avisa");

  youtubeDeMentira(() => ({ corpo: feed(1, "PLAY") }));
  rt = await chamarTestemunhos("POST");
  confere(rt.status === 405, "também só aceita leitura (GET)");

  /* com playlist escolhida, vale a playlist: todos os vídeos entram, sem filtro de título */
  process.env.TESTEMUNHOS_PLAYLIST = "PLtesteDaPlaylist123";
  delete require.cache[require.resolve(path.join(RAIZ, "api", "testemunhos.js"))];
  const testemunhosComPlaylist = require(path.join(RAIZ, "api", "testemunhos.js"));
  pedidosTest = youtubeDeMentira(() => ({ corpo: feed(3, "LISTA") }));
  rt = await new Promise((resolve) => {
    const cabecalhos = {};
    const res = { statusCode: 200, setHeader(n, v) { cabecalhos[n.toLowerCase()] = String(v); }, end(corpo) { resolve({ status: this.statusCode, cabecalhos, corpo }); } };
    testemunhosComPlaylist({ method: "GET", url: "/api/testemunhos", headers: {} }, res);
  });
  dt = JSON.parse(rt.corpo);
  confere(dt.origem === "playlist" && dt.videos.length === 3 && /playlist_id=PLtesteDaPlaylist123/.test(pedidosTest[0] || ""),
    "com playlist escolhida, entram todos os vídeos dela (" + dt.videos.length + ")");
  delete process.env.TESTEMUNHOS_PLAYLIST;
  delete require.cache[require.resolve(path.join(RAIZ, "api", "testemunhos.js"))];
  global.fetch = fetchDeVerdade;

  console.log("▶ vercel.json (regras das capas dos vídeos novos)");
  let regras = null;
  try { regras = JSON.parse(fs.readFileSync(path.join(RAIZ, "vercel.json"), "utf8")).images; } catch (erro) { /* confere abaixo */ }
  confere(regras && Array.isArray(regras.sizes), "vercel.json existe e tem a parte “images”");
  if (regras) {
    const app = fs.readFileSync(path.join(RAIZ, "assets", "app.js"), "utf8");
    const usos = [...app.matchAll(/capaDoYouTube\(v\.id, "([a-z0-9]+)", (\d+)\)/g)].map((m) => ({ arquivo: m[1], largura: Number(m[2]) }));
    const qualidade = Number((app.match(/"&w=" \+ largura \+ "&q=(\d+)"/) || [])[1]);
    confere(usos.length >= 5 && usos.every((u) => regras.sizes.includes(u.largura)), "todas as larguras que o site pede (" + [...new Set(usos.map((u) => u.largura))].sort((a, b) => a - b).join(", ") + ") estão liberadas em images.sizes");
    confere(qualidade > 0 && (!regras.qualities || regras.qualities.includes(qualidade)), "a qualidade que o site pede (" + qualidade + ") está liberada em images.qualities");
    const liberado = (endereco) => {
      const u = new URL(endereco);
      return (regras.domains || []).includes(u.hostname) || (regras.remotePatterns || []).some((p) => (!p.protocol || p.protocol + ":" === u.protocol) && new RegExp(p.hostname).test(u.hostname) && (!p.pathname || new RegExp(p.pathname).test(u.pathname)));
    };
    confere(usos.every((u) => liberado("https://i.ytimg.com/vi/p9HGINt8PLU/" + u.arquivo + ".jpg")), "as capas do YouTube (i.ytimg.com) estão liberadas");
    confere(!liberado("https://exemplo.com/vi/p9HGINt8PLU/hq720.jpg") && !liberado("https://i.ytimg.com.exemplo.net/vi/p9HGINt8PLU/hq720.jpg"), "imagens de outros endereços não estão liberadas");
  }

  if (AO_VIVO) {
    console.log("▶ com o YouTube de verdade");
    d = await videos.montar({ tentativas: 3, limiteMs: 20000 });
    const placar = videos.conferir(d);
    confere(placar.lidas === placar.pedidas, "o YouTube entregou as " + placar.pedidas + " listas" + (d.avisos.length ? " — " + d.avisos.join("; ") : ""));
    for (const quem of Object.keys(videos.CANAIS)) {
      for (const v of (d[quem].videos || [])) console.log("      vídeo  " + (v.data || "    ?     ") + "  " + v.titulo);
      for (const v of (d[quem].shorts || [])) console.log("      curto              " + v.titulo + (v.referencia ? "  (" + v.referencia + ")" : ""));
    }
    const copia = fs.readFileSync(path.join(RAIZ, "assets", "videos-data.js"), "utf8");
    const novos = (d.pastor.videos || []).concat(d.pastora.shorts || []).filter((v) => !copia.includes('"' + v.id + '"'));
    console.log("      " + (novos.length ? novos.length + " vídeo(s) mais novo(s) que a cópia do site: " + novos.map((v) => v.titulo).join(" · ") : "a cópia do site (assets/videos-data.js) está em dia"));
  }

  console.log(falhas === 0 ? "\nVÍDEOS TUDO OK ✅" : "\n" + falhas + " FALHAS ❌");
  process.exit(falhas ? 1 : 0);
})().catch((erro) => { console.error(erro); process.exit(1); });
