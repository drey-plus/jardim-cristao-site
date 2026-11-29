/* Confere o programa que traz os vídeos do Instagram (api/instagram.js).

   Por que existe: esse programa só funciona com a autorização da Meta (o token que a
   igreja cola na Vercel), então não dá para testá-lo de verdade sem a conta conectada.
   Aqui a resposta do Instagram é inventada — com os mesmos campos da documentação
   (business_discovery.media → id, caption, media_type, media_product_type, permalink,
   shortcode, timestamp, thumbnail_url) — e o programa confere se cada um é usado.

   Uso (na pasta do site):  node tools/testar-instagram.js
   Não precisa instalar nada além do Node.js (18 ou mais novo). */
"use strict";
const path = require("path");
const RAIZ = path.resolve(__dirname, "..");
const instagram = require(path.join(RAIZ, "api", "instagram.js"));

let falhas = 0;
function confere(certo, nome) {
  if (certo) console.log("   ok — " + nome);
  else { console.log("   FALHOU — " + nome); falhas++; }
}

/* ── O Instagram de mentira ───────────────────────────────────────────── */
function perfil(usuario, midias) {
  return { business_discovery: { username: usuario, media: { data: midias } } };
}
function video(code, extra) {
  return Object.assign({
    id: "17900000000000000",
    caption: "JESUS VAI MUDAR SUA HISTÓRIA! 🔥 #fe #deus",
    media_type: "VIDEO",
    media_product_type: "REELS",
    permalink: "https://www.instagram.com/reel/" + code + "/",
    shortcode: code,
    timestamp: "2026-11-27T23:30:00+0000",
    thumbnail_url: "https://scontent.cdninstagram.com/v/" + code + ".jpg",
  }, extra || {});
}
const MIDIAS = [
  video("DceAjEXxlq9"),
  { id: "1", media_type: "IMAGE", media_product_type: "FEED", shortcode: "foto12345", caption: "Foto do culto", timestamp: "2026-11-26T10:00:00+0000" },
  { id: "2", media_type: "CAROUSEL_ALBUM", media_product_type: "FEED", shortcode: "album1234", caption: "Álbum", timestamp: "2026-11-25T10:00:00+0000" },
  video("Dbvh9N7xCp7", { caption: "Oração poderosa de libertação\nSegunda linha que não aparece" }),
  video("curto", { caption: "código inválido" }),                       // shortcode com 5 letras: serve
];
function instagramDeMentira(responder) {
  const pedidos = [];
  global.fetch = (url) => {
    pedidos.push(String(url));
    const resposta = responder(String(url));
    if (resposta instanceof Error) return Promise.reject(resposta);
    const corpo = resposta.corpo === undefined ? resposta : resposta.corpo;   // aceita o corpo direto ou { status, corpo }
    return Promise.resolve(new Response(JSON.stringify(corpo), { status: resposta.status || 200 }));
  };
  return pedidos;
}
function chamar(metodo) {
  instagram.esquecer();
  return new Promise((resolve) => {
    const cabecalhos = {};
    const res = {
      statusCode: 200,
      setHeader(n, v) { cabecalhos[n.toLowerCase()] = String(v); },
      end(corpo) { resolve({ status: this.statusCode, cabecalhos, corpo: corpo || "" }); },
    };
    instagram({ method: metodo || "GET", url: "/api/instagram", headers: {} }, res);
  });
}

(async () => {
  const fetchDeVerdade = global.fetch;
  const tokenDeVerdade = process.env.INSTAGRAM_TOKEN;
  const contaDeVerdade = process.env.INSTAGRAM_USER_ID;

  console.log("▶ sem a conta conectada");
  delete process.env.INSTAGRAM_TOKEN;
  delete process.env.INSTAGRAM_USER_ID;
  instagramDeMentira(() => perfil("pastordiegocotrim", MIDIAS));
  let r = await chamar();
  let corpo = JSON.parse(r.corpo);
  confere(r.status === 200, "responde 200 mesmo sem token (nada quebra)");
  confere(corpo.pastor && corpo.pastor.reels.length === 0, "lista vazia: o site usa a lista de reserva");
  confere(corpo.avisos.join(" ").includes("INSTAGRAM_TOKEN"), "avisa o que falta configurar");
  confere(/max-age=60/.test(r.cabecalhos["cache-control"] || ""), "resposta vazia não fica guardada por meia hora");

  console.log("▶ com a conta conectada");
  process.env.INSTAGRAM_TOKEN = "TOKEN-SECRETO-DE-TESTE";
  process.env.INSTAGRAM_USER_ID = "17841400000000000";
  const pedidos = instagramDeMentira((url) => {
    const usuario = /business_discovery\.username\(([^)]+)\)/.exec(decodeURIComponent(url));
    return perfil(usuario ? usuario[1] : "?", MIDIAS);
  });
  r = await chamar();
  corpo = JSON.parse(r.corpo);
  const reels = corpo.pastor.reels;
  confere(pedidos.length === 2, "consulta os dois perfis");
  confere(pedidos.every((u) => /graph\.facebook\.com\/v21\.0\//.test(u)), "usa a API oficial da Meta");
  confere(!r.corpo.includes("TOKEN-SECRETO-DE-TESTE"), "a resposta ao site não leva o token");
  confere(reels.length === 3, "traz só vídeo: foto e álbum ficam de fora");
  confere(reels[0].code === "DceAjEXxlq9", "o primeiro cartão é o vídeo mais novo");
  confere(reels[0].link === "https://www.instagram.com/reel/DceAjEXxlq9/", "o link abre o reel no Instagram");
  confere(reels[0].titulo === "Jesus vai mudar sua história!", "título: sem emoji, sem #hashtag e com maiúscula só no começo");
  confere(reels[0].data === "2026-11-27", "data no fuso de São Paulo");
  confere(/^https:\/\/scontent/.test(reels[0].capa || ""), "usa a miniatura que o Instagram manda");
  confere(reels[1].titulo === "Oração poderosa de libertação", "só a primeira linha da legenda vira título");
  confere(/max-age=300/.test(r.cabecalhos["cache-control"] || "") && /s-maxage=1800/.test(r.cabecalhos["cache-control"] || ""),
    "lista completa vale meia hora na Vercel");
  confere(corpo.pastora && corpo.pastora.reels.length === 3, "cada pastor tem a sua lista");

  console.log("▶ segunda visita");
  const antes = pedidos.length;
  const r2 = await new Promise((resolve) => {
    const res = { statusCode: 200, setHeader() {}, end(c) { resolve(c); } };
    instagram({ method: "GET", url: "/api/instagram", headers: {} }, res);
  });
  confere(pedidos.length === antes, "não consulta o Instagram de novo antes de 5 minutos");
  confere(r2 === r.corpo || JSON.parse(r2).geradoEm === corpo.geradoEm, "devolve a mesma lista guardada");

  console.log("▶ erro do Instagram");
  instagramDeMentira(() => ({ status: 400, corpo: { error: { message: "Error validating access token" } } }));
  r = await chamar();
  corpo = JSON.parse(r.corpo);
  confere(r.status === 200, "erro do Instagram não derruba a página");
  confere(corpo.pastor.reels.length === 0, "sem vídeos: o site fica com a lista de reserva");
  confere(corpo.avisos.join(" ").includes("access token"), "o motivo aparece no aviso");

  console.log("▶ outros pedidos");
  r = await chamar("POST");
  confere(r.status === 405, "só aceita GET/HEAD");

  console.log("▶ título longo");
  const longo = instagram.arrumarLegenda("a".repeat(200));
  confere(longo.length <= 90 && /…$/.test(longo), "corta legenda comprida em 90 letras com reticências");

  global.fetch = fetchDeVerdade;
  if (tokenDeVerdade === undefined) delete process.env.INSTAGRAM_TOKEN; else process.env.INSTAGRAM_TOKEN = tokenDeVerdade;
  if (contaDeVerdade === undefined) delete process.env.INSTAGRAM_USER_ID; else process.env.INSTAGRAM_USER_ID = contaDeVerdade;

  console.log(falhas ? "\n❌ INSTAGRAM COM FALHAS: " + falhas : "\n✅ INSTAGRAM TUDO OK");
  process.exitCode = falhas ? 1 : 0;
})();
