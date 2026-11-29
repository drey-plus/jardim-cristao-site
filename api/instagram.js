/* =========================================================
   INSTAGRAM SEMPRE EM DIA  —  endereço no site:  /api/instagram
   ---------------------------------------------------------
   Traz os vídeos/reels mais recentes dos perfis dos pastores para a
   aba Mensagens. Diferente do YouTube, o Instagram NÃO publica uma
   lista pública: é preciso uma autorização oficial da Meta.

   Como funciona: este programa pede à API do Instagram (Graph API, o
   recurso “Business Discovery”) os últimos vídeos de um perfil público
   profissional. A Vercel guarda a resposta por meia hora, então o
   Instagram é consultado no máximo duas vezes por hora.

   O que é preciso configurar (uma vez só, no painel da Vercel):
     INSTAGRAM_TOKEN .... código de acesso de longa duração da Meta
     INSTAGRAM_USER_ID .. código da conta do Instagram que autorizou
   O passo a passo está em COMO-CONECTAR-INSTAGRAM.md.

   Sem essas duas variáveis, este endereço responde com uma lista vazia
   e um recado — e o site continua mostrando a lista de reserva
   (assets/instagram-data.js). Nada quebra.

   No computador, na pasta do site:
     node api/instagram.js      mostra a lista deste momento (ou o que falta)
     node tools/testar-instagram.js   confere este programa
   ========================================================= */
"use strict";

/* Os perfis que aparecem no site. "usuario" é o @ do Instagram (sem o @). */
const CONTAS = {
  pastor: { nome: "Pr. Diego Cotrim", usuario: "pastordiegocotrim" },
  pastora: { nome: "Pra. Carolina Cotrim", usuario: "carolinagcotrim" },
};

const QUANTOS = 8;                 // quantos vídeos trazer de cada perfil
const VERSAO_DA_API = "v21.0";
const VALE_NA_VERCEL = 1800;       // a hospedagem consulta o Instagram de novo depois de meia hora
const VALE_NO_NAVEGADOR = 300;     // o navegador de quem visita não pergunta de novo antes de 5 minutos
const VALE_NA_MEMORIA = 300;       // pedidos seguidos reaproveitam a mesma lista por 5 minutos
const CODIGO = /^[A-Za-z0-9_-]{5,20}$/;

// ───────────────────────── Limpeza do texto ─────────────────────────
const EMOJIS = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u200d\ufe0f\u2190-\u21ff\u2b00-\u2bff]+/gu;

/* A legenda do Instagram vem inteira (com emojis, #hashtags, várias linhas).
   Aqui ela vira um título curto: primeira linha, sem enfeites, no máximo 90 letras. */
function arrumarLegenda(legenda) {
  let t = String(legenda || "").replace(EMOJIS, " ").replace(/#[\p{L}\p{N}_]+/gu, " ");
  t = t.split("\n").map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean)[0] || "";
  t = t.replace(/^[|\-–—•\s]+/, "").replace(/\s*[|]\s*$/, "").trim();
  if (!t) return "";
  const letras = Array.from(t).filter((c) => /\p{L}/u.test(c));
  const maiusculas = letras.filter((c) => /\p{Lu}/u.test(c)).length;
  if (letras.length && maiusculas / letras.length > 0.7) {           // LEGENDA TODA EM MAIÚSCULAS
    t = t.toLowerCase().replace(/(^|[.!?…]\s+)([a-zà-ÿ])/g, (tudo, antes, letra) => antes + letra.toUpperCase());
  }
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (t.length > 90) t = t.slice(0, 87).replace(/[\s,;:.-]+$/, "") + "…";
  return t;
}

/* Dia da publicação em São Paulo (AAAA-MM-DD). */
function diaEmSaoPaulo(iso) {
  const quando = new Date(iso);
  if (!iso || isNaN(quando.getTime())) return "";
  try {
    const p = {};
    for (const parte of new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(quando)) p[parte.type] = parte.value;
    if (p.year && p.month && p.day) return p.year + "-" + p.month + "-" + p.day;
  } catch (erro) { /* cai na conta abaixo */ }
  return new Date(quando.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

/* Só vídeo interessa: reels e vídeos do feed. Foto e carrossel ficam de fora. */
function ehVideo(item) {
  const produto = String(item.media_product_type || "").toUpperCase();
  const tipo = String(item.media_type || "").toUpperCase();
  if (produto === "REELS" || produto === "IGTV") return true;
  return tipo === "VIDEO";
}

/* Um item da API vira um cartão do site. */
function viraCartao(item) {
  const code = String(item.shortcode || "").trim();
  if (!CODIGO.test(code)) return null;
  const titulo = arrumarLegenda(item.caption);
  const cartao = {
    code,
    link: "https://www.instagram.com/reel/" + code + "/",
    titulo: titulo || "Publicação no Instagram",
  };
  const data = diaEmSaoPaulo(item.timestamp);
  if (data) cartao.data = data;
  const capa = String(item.thumbnail_url || item.media_url || "").trim();
  if (/^https:\/\//.test(capa)) cartao.capa = capa;
  return cartao;
}

// ───────────────────────── Instagram ─────────────────────────
function lerCredenciais() {
  const token = String(process.env.INSTAGRAM_TOKEN || "").trim();
  const conta = String(process.env.INSTAGRAM_USER_ID || "").trim();
  return { token, conta };
}

async function baixar(url, limiteMs) {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), limiteMs);
  try {
    const resposta = await fetch(url, { signal: controle.signal, headers: { Accept: "application/json" } });
    const texto = await resposta.text();
    let dados = null;
    try { dados = JSON.parse(texto); } catch (erro) { dados = null; }
    if (!resposta.ok) {
      const recado = dados && dados.error && dados.error.message ? dados.error.message : "o Instagram respondeu " + resposta.status;
      throw new Error(recado);
    }
    if (!dados) throw new Error("a resposta do Instagram não foi entendida");
    return dados;
  } catch (erro) {
    throw new Error(erro && erro.name === "AbortError" ? "o Instagram demorou demais para responder" : String((erro && erro.message) || erro));
  } finally {
    clearTimeout(relogio);
  }
}

/* Pede os últimos vídeos de um perfil. Devolve { reels } ou { motivo }. */
async function lerPerfil(usuario, credenciais, opcoes) {
  const campos = "business_discovery.username(" + usuario + "){username,media.limit(" + (QUANTOS * 2) + ")" +
    "{id,caption,media_type,media_product_type,permalink,shortcode,timestamp,thumbnail_url,media_url}}";
  const url = "https://graph.facebook.com/" + VERSAO_DA_API + "/" + encodeURIComponent(credenciais.conta) +
    "?fields=" + encodeURIComponent(campos) + "&access_token=" + encodeURIComponent(credenciais.token);
  let motivo = "";
  for (let tentativa = 0; tentativa < opcoes.tentativas; tentativa++) {
    try {
      const dados = await baixar(url, opcoes.limiteMs);
      const descoberta = dados && dados.business_discovery;
      if (!descoberta) throw new Error("o perfil @" + usuario + " não foi encontrado (é preciso ser público e profissional)");
      const midias = (descoberta.media && descoberta.media.data) || [];
      const reels = midias.filter(ehVideo).map(viraCartao).filter(Boolean).slice(0, QUANTOS);
      if (reels.length) return { reels };
      motivo = "nenhum vídeo publicado nos últimos posts de @" + usuario;
    } catch (erro) {
      motivo = String((erro && erro.message) || erro);
    }
  }
  return { motivo, reels: [] };
}

/* A lista completa, no mesmo formato de assets/instagram-data.js. */
async function montar(opcoes) {
  opcoes = Object.assign({ tentativas: 2, limiteMs: 6000 }, opcoes);
  const resultado = { geradoEm: new Date().toISOString(), avisos: [] };
  for (const [chave, conta] of Object.entries(CONTAS)) {
    resultado[chave] = { nome: conta.nome, usuario: conta.usuario, perfil: "https://www.instagram.com/" + conta.usuario + "/", reels: [] };
  }
  const credenciais = lerCredenciais();
  if (!credenciais.token || !credenciais.conta) {
    resultado.avisos.push("Instagram ainda não conectado: falta INSTAGRAM_TOKEN e INSTAGRAM_USER_ID na Vercel (veja COMO-CONECTAR-INSTAGRAM.md)");
    return resultado;
  }
  await Promise.all(Object.entries(CONTAS).map(async ([chave, conta]) => {
    const lido = await lerPerfil(conta.usuario, credenciais, opcoes);
    resultado[chave].reels = lido.reels;
    if (lido.motivo) resultado.avisos.push(chave + ": " + lido.motivo);
  }));
  return resultado;
}

function conferir(dados) {
  let pedidas = 0, lidas = 0;
  for (const chave of Object.keys(CONTAS)) {
    pedidas++;
    if (dados && dados[chave] && dados[chave].reels && dados[chave].reels.length) lidas++;
  }
  return { pedidas, lidas };
}

// ───────────────────────── Resposta do endereço /api/instagram ─────────────────────────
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
  } else if (dados) {                                        // veio vazio ou só uma parte: tenta de novo em 5 minutos
    corpo = dados;
    validade = "public, max-age=60, s-maxage=300";
  } else {
    corpo = { erro: "O Instagram não respondeu agora.", avisos: [] };
    validade = "no-store";
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", validade);
  res.end(metodo === "HEAD" ? undefined : JSON.stringify(corpo));
}

module.exports = responder;
/* para as ferramentas da pasta tools/ (os nomes abaixo não interferem no funcionamento na Vercel) */
Object.assign(responder, { CONTAS, arrumarLegenda, diaEmSaoPaulo, ehVideo, viraCartao, lerPerfil, montar, conferir, esquecer() { naMemoria = null; } });

/* Rodado direto no computador:  node api/instagram.js  → mostra a lista deste momento */
if (require.main === module) {
  montar({ tentativas: 1, limiteMs: 10000 }).then((dados) => {
    process.stdout.write(JSON.stringify(dados, null, 2) + "\n");
    for (const aviso of dados.avisos) process.stderr.write("⚠ " + aviso + "\n");
    process.exitCode = conferir(dados).lidas === conferir(dados).pedidas ? 0 : 1;
  });
}
