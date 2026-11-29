/* Teste de funcionamento: roda os scripts do site de verdade em cada página (via jsdom) e confere o resultado.
   Uso (na pasta do site):  npm install jsdom   (uma vez só)   e depois   node tools/runtime-test.js
   Funciona em qualquer pasta: o site é procurado ao lado da pasta tools/. */
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require("jsdom")); }
catch (e) { console.error("Falta o pacote jsdom. Na pasta do site, rode:  npm install jsdom"); process.exit(2); }
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");   // pasta do site (a que contém a pasta tools)
const PAGES = fs.readdirSync(ROOT).filter(f => f.endsWith(".html")).sort();
const ler = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

let failures = 0;
function assert(cond, label) {
  if (cond) console.log("   ok — " + label);
  else { console.log("   FALHOU — " + label); failures++; }
}

for (const page of PAGES) {
  console.log("▶ " + page);
  const html = ler(page);
  const errors = [];
  /* jsdom não navega de verdade: os avisos de navegação não interessam aqui */
  const vcPagina = new VirtualConsole();
  vcPagina.on("jsdomError", () => {});
  const dom = new JSDOM(html, { url: "http://localhost/" + page, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vcPagina });
  const w = dom.window;
  w.addEventListener("error", e => errors.push(e.message));
  // roda os scripts na ordem em que a página os carrega
  const scripts = [...w.document.querySelectorAll("script[src]")].map(s => s.getAttribute("src")).filter(src => !/^https?:/.test(src));
  try { for (const src of scripts) w.eval(ler(src)); } catch (e) { errors.push(String(e)); }

  const d = w.document;
  const D = w.SITE_DATA || {};
  const header = d.getElementById("site-header");
  const footer = d.getElementById("site-footer");

  /* App (PWA): o manifesto e as tags do iPhone são o que fazem o site virar app no celular */
  assert(d.querySelector('meta[name="apple-mobile-web-app-capable"][content="yes"]') &&
    d.querySelector('meta[name="apple-mobile-web-app-title"]'),
    "app: a página tem as tags do iPhone (abre em tela cheia com o nome do app)");

  /* Medição (Google Analytics 4 / Ads): o arquivo entra em todas as páginas, mas fica quieto
     enquanto os códigos não estiverem preenchidos em site-data.js → analytics */
  assert(scripts.includes("assets/analytics.js"), "medição: a página carrega assets/analytics.js");
  assert(!d.querySelector('script[src*="googletagmanager.com"]') && typeof w.gtag === "undefined",
    "medição: sem código configurado, nada do Google é carregado");

  // cabeçalho
  assert(header && header.querySelectorAll(".nav-link").length >= 7, "cabeçalho: menu montado (" + (header ? header.querySelectorAll(".nav-link").length : 0) + " links)");
  assert(header && [...header.querySelectorAll(".nav-link")].every(a => a.querySelector("svg") && a.textContent.trim()), "cabeçalho: cada item do menu tem ícone e nome");
  assert(header && header.querySelector(".brand-mark"), "cabeçalho: logo presente");
  /* páginas fora do menu (as de leitura legal e a de “não encontrado”) não têm item ativo */
  if (!["privacidade.html", "termos.html", "404.html"].includes(page)) {
    assert(header.querySelectorAll("a.nav-link.is-active").length === 1, "cabeçalho: um (e só um) item ativo");
  }
  /* Redes no topo: cada ícone abre a lista de perfis, para a pessoa escolher */
  const topo = header && header.querySelector(".top-social");
  assert(topo && topo.querySelectorAll(".top-rede").length === 3, "cabeçalho: Instagram, YouTube e WhatsApp no topo (sem o botão “Planeje sua visita”)");
  assert(header && !header.querySelector(".nav-cta") && !header.querySelector('.nav-actions a[href="contato.html#visita"]'), "cabeçalho: o botão “Planeje sua visita” saiu do topo");
  assert(topo && topo.querySelector('a[href^="https://wa.me/"]'), "cabeçalho: WhatsApp da igreja vai direto para a conversa");
  const btnIg = topo && topo.querySelector('[aria-controls="rede-instagram"]');
  const btnYt = topo && topo.querySelector('[aria-controls="rede-youtube"]');
  const listaIg = d.getElementById("rede-instagram"), listaYt = d.getElementById("rede-youtube");
  assert(btnIg && btnYt && listaIg && listaYt && listaIg.hidden && listaYt.hidden, "cabeçalho: as listas de perfis começam fechadas");
  if (btnIg && listaIg) {
    btnIg.click();
    const linksIg = [...listaIg.querySelectorAll("a")];
    assert(!listaIg.hidden && btnIg.getAttribute("aria-expanded") === "true" && linksIg.length === 3,
      "Instagram: abre com os 3 perfis (" + linksIg.length + ")");
    assert(linksIg.every(a => /^https:\/\/www\.instagram\.com\//.test(a.getAttribute("href")) && a.textContent.trim()), "Instagram: cada perfil leva ao endereço certo, com nome");
    assert(linksIg.some(a => /Igreja Jardim Cristão/.test(a.textContent)), "Instagram: o perfil da igreja está na lista");
    btnYt.click();
    assert(listaIg.hidden && btnIg.getAttribute("aria-expanded") === "false" && !listaYt.hidden, "YouTube: abrir uma lista fecha a outra");
    const linksYt = [...listaYt.querySelectorAll("a")];
    assert(linksYt.length === 2 && linksYt.every(a => /^https:\/\/www\.youtube\.com\/@/.test(a.getAttribute("href"))),
      "YouTube: os canais do Pr. Diego e da Pra. Carolina (" + linksYt.length + ")");
    assert(/Pr\. Diego/.test(listaYt.textContent) && /Pra\. Carolina/.test(listaYt.textContent), "YouTube: os nomes dos pastores aparecem");
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert(listaYt.hidden && btnYt.getAttribute("aria-expanded") === "false" && d.activeElement === btnYt, "as listas fecham com Esc e o foco volta para o ícone");
  }

  /* No celular estreito a barra azul fica só com o WhatsApp: os perfis vão para o menu ☰ */
  const fichas = header && [...header.querySelectorAll("#mobile-menu .m-redes a")];
  assert(fichas && fichas.length === 6, "menu do celular: as 6 redes em fichas (" + (fichas ? fichas.length : 0) + ")");
  if (fichas && fichas.length) {
    assert(fichas.every(a => a.getAttribute("href") && a.textContent.trim() && a.querySelector(".ic")),
      "menu do celular: cada ficha tem desenho, nome e endereço");
    assert(/Igreja/.test(fichas[0].textContent), "menu do celular: a igreja aparece primeiro (“" + fichas[0].textContent.trim() + "”)");
  }

  const frase = header && header.querySelector("[data-proximo-frase]");
  assert(frase && /^Próximo culto: (hoje|amanhã|domingo|quarta-feira|sexta-feira), às \d{1,2}h(\d{2})?$/.test(frase.textContent.trim()), "cabeçalho: próximo culto calculado (“" + (frase ? frase.textContent.trim() : "") + "”)");

  // rodapé
  assert(footer && /CNPJ 48\.053\.320\/0001-36/.test(footer.textContent), "rodapé: CNPJ correto");
  /* rodapé: um ícone por rede, com a escolha de perfil igual à do topo */
  const social = footer && footer.querySelector(".social-row");
  const fIg = footer && footer.querySelector('[aria-controls="f-rede-instagram"]');
  const fYt = footer && footer.querySelector('[aria-controls="f-rede-youtube"]');
  const listFIg = d.getElementById("f-rede-instagram"), listFYt = d.getElementById("f-rede-youtube");
  assert(social && social.querySelectorAll(".rede-menu").length === 2, "rodapé: Instagram e YouTube são ícones que abrem a lista de perfis");
  assert(social && [...social.children].filter(el => el.matches("a.f-rede")).length === 1, "rodapé: TikTok vai direto (só um perfil)");
  assert(fIg && fYt && listFIg && listFYt && listFIg.hidden && listFYt.hidden, "rodapé: as listas de perfis começam fechadas");
  if (fIg && listFIg && fYt && listFYt) {
    fIg.click();
    assert(!listFIg.hidden && fIg.getAttribute("aria-expanded") === "true" && listFIg.querySelectorAll("a").length === 3,
      "rodapé: Instagram abre com os 3 perfis");
    fYt.click();
    assert(listFIg.hidden && !listFYt.hidden && listFYt.querySelectorAll("a").length === 2,
      "rodapé: YouTube abre com os 2 canais e fecha o Instagram");
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert(listFYt.hidden && fYt.getAttribute("aria-expanded") === "false" && d.activeElement === fYt,
      "rodapé: Esc fecha a lista e devolve o foco ao ícone");
  }
  assert(footer && /Rua José Maria Lisboa, 283/.test(footer.textContent), "rodapé: endereço");
  assert(footer && footer.querySelector('a[href="privacidade.html"]') && footer.querySelector('a[href="termos.html"]'), "rodapé: links Política + Termos");
  assert(footer && /Domingos, 10h e 18h/.test(footer.textContent), "rodapé: horários vêm do site-data");
  assert(footer && footer.querySelector('a[href="sobre.html#cremos"]'), "rodapé: link para a Confissão de Fé");

  // links, ícones e imagens
  const waBtns = [...d.querySelectorAll('[data-bind^="wa:"]')];
  if (waBtns.length) {
    assert(waBtns.every(a => /^https:\/\/wa\.me\/5511940648697\?text=/.test(a.getAttribute("href"))), waBtns.length + " botão(ões) de WhatsApp com mensagem pronta");
  }
  assert(d.querySelector(".skip-link") && d.getElementById("conteudo"), "acessibilidade: “pular para o conteúdo” + #conteudo");
  const imgs = [...d.querySelectorAll("img")];
  assert(imgs.every(i => i.hasAttribute("alt")), "<img> com alt (cabeçalho/rodapé incluídos: " + imgs.length + ")");
  assert(imgs.every(i => /^https?:/.test(i.getAttribute("src")) || fs.existsSync(path.join(ROOT, i.getAttribute("src")))), "todas as imagens existem na pasta do site");
  const semDesenho = [...d.querySelectorAll("[data-ic]")].filter(el => !el.querySelector("svg") || !el.querySelector("svg").innerHTML.trim());
  assert(semDesenho.length === 0, "ícones desenhados (" + d.querySelectorAll("[data-ic]").length + ")" + (semDesenho.length ? " — sem desenho: " + semDesenho.map(e => e.getAttribute("data-ic")).join(", ") : ""));
  assert(d.querySelectorAll("button:not([type])").length === 0, "todo botão declara o tipo");

  // ordem dos blocos na home: pastores, depois o trio (versículo/vídeos/contato), depois ação social
  if (page === "index.html") {
    const bloco = (id) => { const el = d.getElementById(id); return el ? (el.closest("section") || el) : null; };
    const trio = d.querySelector('main section[aria-label^="Versículo do dia"]');
    const ordem = [bloco("t-quem"), bloco("t-pastores"), trio, bloco("t-social"), bloco("t-onde"), bloco("t-app")];
    const emOrdem = ordem.every((el, i) => el && (i === 0 || (ordem[i - 1].compareDocumentPosition(el) & w.Node.DOCUMENT_POSITION_FOLLOWING)));
    assert(emOrdem, "home: ordem dos blocos = quem somos → pastores → versículo/vídeos/contato → ação social → endereço → app");
  }

  // Testemunhos: os vídeos entram sozinhos e abrem dentro do site, como na aba Mensagens
  if (page === "testemunhos.html") {
    const lista = d.getElementById("lista-testemunhos");
    assert(lista && lista.getAttribute("data-videos") === "testemunhos",
      "Testemunhos: o clique no vídeo abre dentro do site (como na aba Mensagens)");
    assert(!d.querySelector('a[href*="instagram.com/stories/highlights"]') && !d.getElementById("t-destaques"),
      "Testemunhos: a faixa e os links dos destaques do Instagram saíram da página");
    if (lista) {
      lista.className = "t-grade";
      lista.innerHTML = '<a class="v-card" href="https://www.youtube.com/watch?v=hFacaj3-NcI"><span class="v-thumb"></span>' +
        '<span class="v-body"><h3>Testemunho de teste</h3></span></a>';
      lista.querySelector("a").dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w, button: 0 }));
      const janela = d.querySelector(".jc-video");
      assert(!!janela && /youtube-nocookie\.com\/embed\/hFacaj3-NcI/.test(janela.innerHTML),
        "Testemunhos: o vídeo toca na janela do site, sem sair da página");
      d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      assert(!d.querySelector(".jc-video"), "Testemunhos: Esc fecha a janela do vídeo");
    }
  }

  // atalhos que levam a um trecho da própria página
  const internos = [...d.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute("href").slice(1)).filter(Boolean);
  assert(internos.every(id => d.getElementById(id)), internos.length + " atalho(s) dentro da página levam a um trecho que existe");

  // Confissão de Fé (texto oficial, em sobre.html) e citações dela nas outras páginas
  const artigos = [...d.querySelectorAll(".artigo")];
  if (artigos.length) {
    assert(artigos.every((a, i) => a.id === "art-" + (i + 1) && a.querySelector("h3") && a.querySelector('[data-oficial="art-' + (i + 1) + '"]').textContent.trim().length > 40),
      "Confissão de Fé: " + artigos.length + " artigos numerados em ordem, cada um com título e texto");
    const valores = [...d.querySelectorAll(".valores li")];
    assert(valores.length >= 1 && valores.every(li => li.querySelector("svg") && li.querySelector("[data-oficial]").textContent.trim()), "valores: " + valores.length + ", cada um com desenho e texto");
    assert(["visao-teologica", "missao", "visao"].every(k => d.querySelector('[data-oficial="' + k + '"]')), "visão teológica, missão e visão presentes");
  }
  const citas = [...d.querySelectorAll("[data-cita], [data-cita-trecho]")];
  if (citas.length) {
    const sobre = new JSDOM(ler("sobre.html")).window.document;
    const limpo = (t) => t.replace(/\s+/g, " ").trim();
    const certas = citas.filter(c => {
      const base = sobre.querySelector('[data-oficial="' + (c.getAttribute("data-cita") || c.getAttribute("data-cita-trecho")) + '"]');
      if (!base) return false;
      return c.hasAttribute("data-cita") ? limpo(c.textContent) === limpo(base.textContent) : limpo(base.textContent).includes(limpo(c.textContent));
    });
    assert(certas.length === citas.length, citas.length + " citação(ões) da Confissão de Fé iguais ao texto oficial de sobre.html");
  }

  // agenda e próximo culto
  const cultos = [...d.querySelectorAll("[data-culto]")];
  if (cultos.length) {
    const esperados = (D.cultos || []).map(c => c.dia + "-" + c.hora).sort().join(",");
    assert(cultos.map(c => c.getAttribute("data-culto")).sort().join(",") === esperados, "agenda da página bate com a lista de cultos do site-data");
    assert(cultos.filter(c => c.classList.contains("is-next")).length === 1, "agenda: um culto marcado como “próximo”");
  }

  // versículo do dia
  const versiculo = d.querySelector("[data-versiculo-texto]");
  if (versiculo) {
    const V = w.SITE_VERSICULOS || {};
    const dias = V.dias || {};
    const partes = {};
    for (const parte of new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", month: "2-digit", day: "2-digit" }).formatToParts(new Date())) partes[parte.type] = parte.value;
    const doDia = dias[partes.month + "-" + partes.day];
    const ref = d.querySelector("[data-versiculo-ref]");
    assert(Object.keys(dias).length === 366 && doDia && versiculo.textContent === doDia[2] && ref && ref.textContent === doDia[1],
      "versículo do dia vem da lista de assets/versiculos-data.js (" + (doDia ? doDia[1] : "?") + ")");

    /* a lista dos 366 dias está completa, sem repetição e com texto que cabe no cartão */
    const chaves = Object.keys(dias);
    const cheios = chaves.filter(k => Array.isArray(dias[k]) && dias[k][0] && dias[k][1] && (dias[k][2] || "").trim().length > 10);
    const unicos = new Set(chaves.map(k => dias[k][0]));
    const compridos = chaves.filter(k => (dias[k][2] || "").length > 330);
    assert(cheios.length === 366 && unicos.size === 366 && compridos.length === 0,
      "versículo do dia: 366 dias com texto, nenhum repetido e todos cabendo no cartão");

    /* dia que não está na lista (lista incompleta ou data errada no aparelho): mostra outro
       versículo da lista, e não o texto de reserva do HTML */
    const chaveDeHoje = partes.month + "-" + partes.day;
    const semHoje = {};
    chaves.forEach(k => { if (k !== chaveDeHoje) semHoje[k] = dias[k]; });
    const dom2 = new JSDOM(ler("index.html"), { url: "http://localhost/index.html", runScripts: "outside-only", pretendToBeVisual: true });
    const w2 = dom2.window;
    const refs = new Set(Object.keys(semHoje).map(k => semHoje[k][1]));
    const roteiro = [...w2.document.querySelectorAll("script[src]")].map(x => x.getAttribute("src")).filter(src => src && !/^https?:/.test(src));
    for (const src of roteiro) {
      if (/versiculos-data\.js$/.test(src)) { w2.SITE_VERSICULOS = { traducao: V.traducao, dias: semHoje }; continue; }
      w2.eval(ler(src));
    }
    const texto2 = w2.document.querySelector("[data-versiculo-texto]");
    const ref2 = w2.document.querySelector("[data-versiculo-ref]");
    assert(texto2 && ref2 && refs.has(ref2.textContent) && texto2.textContent.trim().length > 10,
      "versículo do dia: dia fora da lista ainda mostra um versículo da lista (nunca fica no texto de reserva)");
  }

  // carrossel
  const car = d.querySelector("[data-carousel]");
  if (car) {
    const slides = car.querySelectorAll(".slide").length;
    assert(slides >= 2 && car.querySelectorAll(".car-ponto").length === slides && car.querySelectorAll(".car-seta").length === 2, "carrossel: " + slides + " destaques, pontos e setas montados");
    assert(car.querySelector(".car-pausa") && car.querySelector(".car-pausa").getAttribute("aria-label"), "carrossel: botão de pausar com nome (ele passa sozinho)");
    assert(d.querySelectorAll("h1").length === 1, "a página tem um único título principal (h1)");
  }

  // vídeos
  if (scripts.some(s => /videos-data\.js$/.test(s))) {
    const V = w.SITE_VIDEOS || {};
    assert(V.pastor && V.pastor.videos && V.pastor.videos.length >= 3, "dados dos vídeos carregados (" + ((V.pastor || {}).videos || []).length + " vídeos)");
    /* quantos cartões cada bloco deve ter: o que a página pede, limitado ao que existe
       na cópia (menos os vídeos da lista “não mostrar”) */
    const ocultosDaPagina = (w.SITE_DATA && w.SITE_DATA.videosOcultos) || [];
    const visiveisNaCopia = ((V.pastor || {}).videos || []).filter(v => ocultosDaPagina.indexOf(v.id) === -1);
    cadaBloco(d, "destaque", n => n === 1, "vídeo em destaque");
    cadaBloco(d, "lista", n => n >= Math.min(3, Math.max(1, visiveisNaCopia.length - 1)), "lista de vídeos");
    cadaBloco(d, "grade", n => n >= Math.min(3, Math.max(1, visiveisNaCopia.length)), "grade de vídeos");
    cadaBloco(d, "curtos", n => n >= 3, "vídeos curtos");
    const linksVideo = [...d.querySelectorAll("[data-videos] a[href], a[data-videos]")].filter(a => !(a.closest && a.closest(".v-vazio")))
      .map(a => a.getAttribute("href"));
    assert(linksVideo.length > 0 && linksVideo.every(h => /^https:\/\/www\.youtube\.com\/(watch\?v=|shorts\/)[\w-]{11}$/.test(h)), "cada vídeo leva ao vídeo certo no YouTube (" + linksVideo.length + " links; o aviso “fica no canal” não conta)");
    const player = d.querySelector('[data-embed="youtube"]');
    if (player) assert(/^https:\/\/www\.youtube-nocookie\.com\/embed\//.test(player.getAttribute("data-embed-src") || ""), "player: endereço do vídeo preparado (só carrega ao tocar)");
    const ocultos = ocultosDaPagina;
    if (ocultos.length) {
      const naPagina = [...d.querySelectorAll("a[href]")].map(a => a.getAttribute("href")).join(" ");
      assert(!ocultos.some(id => naPagina.indexOf(id) !== -1), "vídeos da lista “não mostrar” ficam fora da página (" + ocultos.length + " em site-data.js → videosOcultos)");
      const ficaram = ((V.pastor || {}).videos || []).filter(v => ocultos.indexOf(v.id) === -1);
      const destaque = d.querySelector('[data-videos="destaque"]');
      if (destaque && ficaram[0]) {
        const link = (destaque.matches("a") ? destaque : destaque.querySelector("a")).getAttribute("href");
        assert(link.indexOf(ficaram[0].id) !== -1, "o destaque passa a ser o vídeo mais recente que ficou (" + ficaram[0].titulo + ")");
      }
      if (player) assert((player.getAttribute("data-embed-src") || "").indexOf("videoseries") === -1,
        "player: não usa a lista do canal, para não abrir um vídeo escondido");
    }
  }
  /* A única exceção são os cartões dos reels do Instagram (página Testemunhos): eles já aparecem
     com o player e carregam com loading="lazy", quando o trilho chega perto da tela. */
  const iframesDeFora = [...d.querySelectorAll("iframe")].filter(f => !f.closest("[data-insta-lista]"));
  assert(iframesDeFora.length === 0, "nada de fora é carregado ao abrir a página (sem iframe)");
  assert([...d.querySelectorAll("[data-insta-lista] iframe, [data-insta-lista] .t-insta-quadro iframe")]
    .every(f => f.getAttribute("loading") === "lazy"), "reels do Instagram: os players só carregam perto da tela (lazy)");

  /* Mapa “sob demanda”: abre dentro do cartão e o botão “Voltar” devolve tudo como era,
     sem recarregar a página (era a sensação de não conseguir voltar) */
  const abrirMapa = d.querySelector("[data-embed-abrir]");
  if (abrirMapa) {
    const caixa = abrirMapa.closest("[data-embed]");
    abrirMapa.click();
    const quadro = caixa && caixa.querySelector("iframe");
    const voltar = caixa && caixa.querySelector(".embed-voltar");
    assert(!!quadro && !!voltar, "mapa: abre dentro do cartão e mostra o botão “Voltar”");
    if (voltar) voltar.click();
    assert(!caixa.querySelector("iframe") && !caixa.querySelector(".embed-voltar") && !caixa.hasAttribute("data-embed-ligado"),
      "mapa: “Voltar” devolve o cartão igual ao de antes (sem recarregar a página)");
    assert(d.activeElement === abrirMapa, "mapa: ao voltar, o cursor do teclado fica no botão “Ver o mapa aqui”");
  }

  /* Testemunhos no Instagram (página Testemunhos): trilho com os players, um ao lado do outro */
  const trilhoInsta = d.querySelector("[data-insta-lista]");
  if (trilhoInsta) {
    const cartoes = [...trilhoInsta.querySelectorAll(".t-insta-card")];
    assert(cartoes.length >= 3, "testemunhos do Instagram: um cartão por reel (" + cartoes.length + ")");
    assert(cartoes.every(c => {
      const link = c.querySelector('.t-insta-base a[href*="instagram.com/reel/"]');
      if (!link) return false;
      const i = c.querySelector(".t-insta-quadro iframe");
      if (!i) return !!c.querySelector(".t-insta-quadro--link");   /* post que não toca no Instagram */
      return /^https:\/\/www\.instagram\.com\/reel\/[A-Za-z0-9_-]+\/embed\/\?(?:.*&)?wp=\d+/.test(i.getAttribute("src")) &&
        i.getAttribute("loading") === "lazy" && !!i.getAttribute("title");
    }), "testemunhos do Instagram: cada cartão tem o player do reel (carregado só quando aparece) ou o convite “Ver no Instagram”");
    assert(trilhoInsta.classList.contains("rail") && !d.getElementById("t-insta-lista"),
      "testemunhos do Instagram: os cartões ficam num trilho, dentro da seção dos testemunhos");
    assert(d.querySelectorAll('[data-rail-nav="lista-insta"] button').length === 2,
      "testemunhos do Instagram: setas para ver os anteriores e os próximos");
  }

  /* Redes no cartão (Contato): UM ícone por rede; clicar abre a lista de perfis para escolher */
  const cartaoRedes = d.querySelector("[data-redes-cartao]");
  if (cartaoRedes) {
    const botoes = [...cartaoRedes.querySelectorAll(".c-rede")];
    assert(botoes.length === 3, "redes do cartão: um ícone por rede, sem repetir (" + botoes.length + ")");
    assert(botoes.every(b => b.querySelector("svg")), "redes do cartão: os três ícones são desenhados");
    const comLista = botoes.filter(b => b.getAttribute("aria-controls"));
    const diretos = botoes.filter(b => b.tagName === "A");
    assert(comLista.length + diretos.length === botoes.length && comLista.length >= 1,
      "redes do cartão: rede com vários perfis abre lista; com um perfil só, vai direto (" + comLista.length + " listas, " + diretos.length + " direto)");
    assert(diretos.every(a => /^https:\/\//.test(a.getAttribute("href")) && a.getAttribute("aria-label")), "redes do cartão: o link direto tem endereço e nome");
    const primeiro = comLista[0];
    if (primeiro) {
      const lista = d.getElementById(primeiro.getAttribute("aria-controls"));
      primeiro.click();
      assert(lista && !lista.hidden && lista.querySelectorAll("a").length >= 2 && primeiro.getAttribute("aria-expanded") === "true",
        "redes do cartão: o ícone abre a lista de perfis para escolher");
      d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      assert(lista.hidden && d.activeElement === primeiro, "redes do cartão: Esc fecha a lista e devolve o foco ao ícone");
    }
  }

  // menu do celular
  const toggle = d.getElementById("nav-toggle");
  if (toggle) {
    const menu = d.getElementById("mobile-menu");
    toggle.click();
    assert(menu && !menu.hidden, "menu do celular abre ao clicar");
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert(menu && menu.hidden, "menu do celular fecha com Escape");
  }

  /* Link para fora: abre em outra aba; se o navegador bloquear a aba (acontece em prévias
     dentro de outra página), abre na mesma aba — o clique nunca fica sem resposta. */
  const waTopo = header && header.querySelector('.top-social a[href*="wa.me"]');
  if (waTopo) {
    assert(/^https:\/\/wa\.me\/5511940648697\?text=/.test(waTopo.getAttribute("href")),
      "WhatsApp do topo: número da igreja + mensagem pronta");
    let pedido = null;
    w.open = (u) => { pedido = u; return null; };          // aba bloqueada
    waTopo.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w, button: 0 }));
    assert(pedido === waTopo.href, "WhatsApp do topo: o clique chega ao WhatsApp");
    let ctrl = null;
    w.open = (u) => { ctrl = u; return null; };
    waTopo.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true, view: w, button: 0, ctrlKey: true }));
    assert(ctrl === null, "Ctrl+clique continua por conta do navegador (sem passar pelo plano B)");
  }

  // formulário
  const form = d.getElementById("form-visita");
  if (form) {
    const botao = form.querySelector('button[type="submit"]');
    const erro = d.getElementById("f-nome-erro");
    assert(botao && /Falar com a igreja no WhatsApp/.test(botao.textContent) && botao.getAttribute("data-evento") === "lead_visita",
      "formulário: botão diz o que faz e avisa a conversão (data-evento)");

    let opened = null;
    w.open = (u) => { opened = u; };

    /* sem nome: mostra o aviso e não abre nada */
    form.elements.nome.value = "";
    form.dispatchEvent(new w.Event("submit", { cancelable: true }));
    assert(opened === null && erro && !erro.hidden && form.elements.nome.getAttribute("aria-invalid") === "true",
      "formulário: sem nome, aparece o aviso e o WhatsApp não abre");

    /* com nome: abre o WhatsApp já com nome e culto escolhido, e a conversão é avisada */
    const avisos = [];
    w.dataLayer = { push: (o) => avisos.push(o) };
    w.fbq = (a, b) => avisos.push(a + ":" + b);
    form.elements.nome.value = "Maria Teste";
    form.elements.quando.value = "Domingo, 18h — Culto da noite";
    form.elements.mensagem.value = "Vamos no domingo!";
    form.dispatchEvent(new w.Event("submit", { cancelable: true }));
    assert(opened && opened.startsWith("https://wa.me/5511940648697?text="), "formulário: abre o WhatsApp");
    assert(opened && opened.includes("Maria%20Teste"), "formulário: nome vai na mensagem");
    assert(opened && opened.includes("domingo"), "formulário: recado vai na mensagem");
    const mensagem = decodeURIComponent((opened.split("text=")[1] || ""));
    assert(/Culto que pretendo visitar: Domingo, 18h/.test(mensagem), "formulário: o culto escolhido vai na mensagem pronta");
    assert(erro.hidden && !form.elements.nome.getAttribute("aria-invalid"), "formulário: o aviso vermelho some depois de preencher");
    assert(avisos.some(a => a && a.event === "lead_whatsapp") && avisos.some(a => a === "track:Lead"),
      "formulário: a conversão é avisada para o dataLayer/GA4 e para o Pixel (quando existirem)");
  }

  assert(errors.length === 0, "nenhum erro de script" + (errors.length ? " → " + errors[0].slice(0, 260) : ""));
  w.close();
}

function cadaBloco(d, tipo, regra, nome) {
  d.querySelectorAll('[data-videos="' + tipo + '"]').forEach(el => {
    const n = el.querySelectorAll("a.v-card, a.v-item, a.v-short").length;
    assert(regra(n), nome + " preenchido(a) (" + n + ")");
  });
}

/* =========================================================
   VÍDEOS SEMPRE EM DIA — a página pergunta a api/videos quais são os vídeos de agora.
   Aqui uma resposta de mentira faz o papel do site publicado na Vercel.
   ========================================================= */
async function abrirComVideos(page, preparar) {
  const errors = [];
  const dom = new JSDOM(ler(page), { url: "http://localhost/" + page, runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.addEventListener("error", e => errors.push(e.message));
  if (preparar) preparar(w);
  const scripts = [...w.document.querySelectorAll("script[src]")].map(s => s.getAttribute("src")).filter(src => !/^https?:/.test(src));
  try { for (const src of scripts) w.eval(ler(src)); } catch (e) { errors.push(String(e)); }
  await new Promise(r => setTimeout(r, 25));           // tempo para a resposta de mentira chegar
  return { w, d: w.document, errors };
}
const retrato = (d) => [...d.querySelectorAll("[data-videos], [data-video-capa]")].map(el => el.outerHTML).join("\n");
const responde = (corpo, status) => () => Promise.resolve({ ok: !status || status === 200, status: status || 200, json: () => Promise.resolve(corpo) });

async function testarVideosSempreEmDia() {
  const regras = JSON.parse(ler("vercel.json")).images;
  const naVercel = (src) => {                          // o endereço da capa obedece ao que vercel.json libera?
    const u = new URL(src, "http://localhost/");
    const alvo = new URL(u.searchParams.get("url"));
    return u.pathname === "/_vercel/image" && regras.domains.includes(alvo.hostname) && /^\/vi\/[\w-]{11}\/[a-z0-9]+\.jpg$/.test(alvo.pathname) &&
      regras.sizes.includes(Number(u.searchParams.get("w"))) && regras.qualities.includes(Number(u.searchParams.get("q")));
  };
  for (const page of ["index.html", "sermoes.html"]) {
    console.log("▶ " + page + " — vídeos sempre em dia");
    const base = await abrirComVideos(page);                         // sem a atualização automática (como hoje)
    const V = base.w.SITE_VIDEOS, antes = retrato(base.d);
    const escondidos = (base.w.SITE_DATA && base.w.SITE_DATA.videosOcultos) || [];
    const visiveisNaCopia = ((V.pastor || {}).videos || []).filter(v => escondidos.indexOf(v.id) === -1);
    const so = (v) => ({ id: v.id, titulo: v.titulo, tituloOriginal: v.tituloOriginal, data: v.data, referencia: v.referencia });
    const nova = {
      geradoEm: "2099-01-01T12:00:00.000Z", avisos: [],
      pastor: { nome: "outro nome", videos: [{ id: "NOVO_VIDEO1", titulo: "Vídeo que acabou de sair", data: "2098-12-31" }].concat(V.pastor.videos.map(so)),
        shorts: [{ id: "NOVO_CURTO2", titulo: "Curto novo do Pr. Diego", referencia: "Salmo 1:1" }] },
      pastora: { videos: [], shorts: [{ id: "NOVO_CURTO1", titulo: "Curto que acabou de sair", referencia: "Salmo 23:1" }].concat(V.pastora.shorts.slice(0, 5).map(so)) },
    };

    // 1) a lista nova chega
    let pedidos = [];
    let t = await abrirComVideos(page, w => { w.fetch = (u) => { pedidos.push(u); return responde(nova)(); }; });
    const pediuVideos = pedidos.filter(u => /^api\/videos/.test(String(u))).length;
    const pediuInstagram = pedidos.filter(u => /^api\/instagram/.test(String(u))).length;
    assert(pediuVideos === 1 && pedidos.length === pediuVideos + pediuInstagram && pediuInstagram === (page === "sermoes.html" ? 1 : 0),
      "a página pergunta uma vez ao próprio site (api/videos" + (page === "sermoes.html" ? " e api/instagram)" : ")"));
    const blocos = (doc) => [...doc.querySelectorAll('[data-videos="destaque"], [data-videos="grade"], [data-videos="lista"], [data-videos="tile-pastor"]')].filter(el => !(Number(el.getAttribute("data-de")) > 0));
    if (!blocos(base.d).length) {            /* página só com os vídeos curtos (sermoes.html) */
      const curto = (doc, tipo) => { const el = doc.querySelector('[data-videos="' + tipo + '"]'), a = el && (el.matches("a") ? el : el.querySelector("a")); return a ? a.getAttribute("href") : ""; };
      assert(curto(t.d, "curtos") === "https://www.youtube.com/shorts/NOVO_CURTO1" &&
        curto(t.d, "curtos-pastor") === "https://www.youtube.com/shorts/NOVO_CURTO2",
        "os vídeos curtos novos passam a ser os primeiros dos dois trilhos");
      assert(t.errors.length === 0, "nenhum erro de script");
      base.w.close();
      continue;
    }
    const primeiros = blocos(t.d).map(el => (el.matches("a") ? el : el.querySelector("a")).getAttribute("href"));
    assert(primeiros.length === blocos(base.d).length && primeiros.length >= 1 && primeiros.every(h => h === "https://www.youtube.com/watch?v=NOVO_VIDEO1"),
      "o vídeo novo passa a ser o primeiro em " + primeiros.length + " bloco(s) de mensagens");
    const primeiroCurto = (doc, tipo) => { const el = doc.querySelector('[data-videos="' + tipo + '"]'), a = el && (el.matches("a") ? el : el.querySelector("a")); return a ? a.getAttribute("href") : ""; };
    const curtosNovos = ["curtos", "tile-pastora"].map(tipo => primeiroCurto(t.d, tipo)).filter(Boolean);
    assert(curtosNovos.length >= 1 && curtosNovos.every(h => h === "https://www.youtube.com/shorts/NOVO_CURTO1"), "o vídeo curto novo da pastora passa a ser o primeiro");
    if (t.d.querySelector('[data-videos="curtos-pastor"]')) {
      assert(primeiroCurto(t.d, "curtos-pastor") === "https://www.youtube.com/shorts/NOVO_CURTO2", "os vídeos curtos do Pr. Diego vêm do canal dele, do mais novo para o mais antigo");
    }
    const linksMensagens = (doc) => [...doc.querySelectorAll('a[href*="youtube.com/watch?v="]')].map(a => a.getAttribute("href"));
    assert(linksMensagens(t.d).length === linksMensagens(base.d).length &&
      !linksMensagens(t.d).includes("https://www.youtube.com/watch?v=" + visiveisNaCopia[visiveisNaCopia.length - 1].id),
      "a quantidade de cartões de mensagem continua a mesma (" + linksMensagens(t.d).length + ") e o mais antigo sai");
    const capas = [...t.d.querySelectorAll("[data-videos] img, img[data-video-capa]")];
    const novas = capas.filter(i => /NOVO_/.test(decodeURIComponent(i.getAttribute("src")))), velhas = capas.filter(i => !novas.includes(i));
    const cartoes = [...t.d.querySelectorAll("a.v-card")];
    if (novas.length) assert(novas.every(i => naVercel(i.getAttribute("src")) && naVercel(i.getAttribute("data-reserva"))),
      "capas dos vídeos novos: vêm pelo próprio site, só com o que vercel.json libera (" + novas.length + ", cada uma com reserva)");
    if (cartoes.length) {
      assert(cartoes.every(c => /NOVO_VIDEO1/.test(c.getAttribute("href")) ? !c.querySelector(".v-dur") : !!c.querySelector(".v-dur")), "o vídeo novo aparece sem a duração; os outros continuam com ela");
      assert(velhas.length >= 3 && velhas.every(i => !i.hasAttribute("data-reserva") && fs.existsSync(path.join(ROOT, i.getAttribute("src")))), "vídeos que já estavam na cópia: capas gravadas no site (" + velhas.length + ")");
      assert(/Vídeo que acabou de sair/.test(t.d.body.textContent), "o título novo aparece no cartão");
    } else {
      /* home sem cartões de vídeo: quem muda são os dois cartões dos canais */
      const doPastor = t.d.querySelector('[data-videos="tile-pastor"]'), daPastora = t.d.querySelector('[data-videos="tile-pastora"]');
      if (doPastor) assert(doPastor.getAttribute("href") === "https://www.youtube.com/watch?v=NOVO_VIDEO1" &&
        /NOVO_VIDEO1/.test(decodeURIComponent((doPastor.querySelector("img") || {}).src || "")),
        "o cartão do Pr. Diego na home passa a mostrar (e abrir) o vídeo novo");
      if (daPastora) assert(daPastora.getAttribute("href") === "https://www.youtube.com/shorts/NOVO_CURTO1",
        "o cartão da Pra. Carolina na home passa a mostrar o vídeo curto novo");
      assert(velhas.every(i => fs.existsSync(path.join(ROOT, i.getAttribute("src")))), "capas que vêm da cópia continuam gravadas no site (" + velhas.length + ")");
    }
    assert(!/outro nome/.test(t.d.body.textContent), "o nome do canal continua sendo o do site");
    const guardado = JSON.parse(t.w.localStorage.getItem("jc-videos") || "null");
    assert(guardado && guardado.geradoEm === nova.geradoEm && guardado.pastor.videos[0].id === "NOVO_VIDEO1", "a lista nova fica guardada no aparelho para a próxima visita");
    const player = t.d.querySelector('[data-embed="youtube"]');
    if (player) assert(escondidos.length
      ? /^https:\/\/www\.youtube-nocookie\.com\/embed\/NOVO_VIDEO1\?/.test(player.getAttribute("data-embed-src"))
      : /^https:\/\/www\.youtube-nocookie\.com\/embed\/videoseries\?list=UULF/.test(player.getAttribute("data-embed-src")),
      "player: toca o vídeo mais recente que aparece (os escondidos não tocam nem pela lista do canal)");
    assert(t.errors.length === 0, "nenhum erro de script" + (t.errors.length ? " → " + t.errors[0].slice(0, 200) : ""));

    // 2) capa que não carrega
    const comReserva = novas.find(i => !i.hasAttribute("data-video-capa") && i.getAttribute("data-reserva") !== i.getAttribute("src"));
    if (comReserva) {
      const reserva = comReserva.getAttribute("data-reserva");
      comReserva.dispatchEvent(new t.w.Event("error"));
      const trocou = comReserva.getAttribute("src") === reserva && !comReserva.hasAttribute("data-reserva");
      comReserva.dispatchEvent(new t.w.Event("error"));
      assert(trocou && comReserva.style.visibility === "hidden", "capa que não carrega: tenta a de reserva; se ela também falhar, some só a imagem");
    }
    const cartaz = t.d.querySelector("img[data-video-capa]");
    if (cartaz) {
      cartaz.dispatchEvent(new t.w.Event("error")); cartaz.dispatchEvent(new t.w.Event("error"));
      assert(cartaz.getAttribute("src") === base.w.document.querySelector("img[data-video-capa]").getAttribute("data-capa-da-pagina") && fs.existsSync(path.join(ROOT, cartaz.getAttribute("src"))), "capa do player que não carrega: volta a foto que já estava na página");
    }
    const local = velhas.find(i => !i.hasAttribute("data-video-capa"));
    if (local) {
      local.dispatchEvent(new t.w.Event("error"));
      assert(local.style.visibility !== "hidden", "imagens gravadas no site não são escondidas por esse cuidado");
    }

    // 3) quando não há resposta boa, tudo fica como estava
    const quietos = [
      ["hospedagem sem a atualização automática (404)", responde(null, 404)],
      ["YouTube fora do ar (503)", responde({ erro: "x" }, 503)],
      ["sem internet", () => Promise.reject(new Error("sem rede"))],
      ["resposta que não é uma lista", () => Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new Error("não é JSON")) })],
      ["resposta vazia", responde({})],
      ["lista sem data de geração", responde(Object.assign({}, nova, { geradoEm: "ontem" }))],
      ["lista com códigos de vídeo inválidos", responde({ geradoEm: nova.geradoEm, pastor: { videos: [{ id: "curto", titulo: "x" }, { id: "../../etc/pwd", titulo: "y" }, { id: "NOVO_VIDEO1" }] }, pastora: { shorts: "nada" } })],
    ];
    for (const [nome, falso] of quietos) {
      t = await abrirComVideos(page, w => { w.fetch = falso; });
      assert(retrato(t.d) === antes && t.w.localStorage.getItem("jc-videos") === null && t.errors.length === 0, nome + ": a página fica com a cópia, sem erro");
    }

    // 4) só uma das listas veio
    t = await abrirComVideos(page, w => { w.fetch = responde(Object.assign({}, nova, { pastor: { videos: null, shorts: [] } })); });
    const hrefs = [...t.d.querySelectorAll("[data-videos] a[href], a[data-videos]")].map(a => a.getAttribute("href"));
    assert(hrefs.includes("https://www.youtube.com/shorts/NOVO_CURTO1") && !hrefs.includes("https://www.youtube.com/watch?v=NOVO_VIDEO1") && hrefs.includes("https://www.youtube.com/watch?v=" + visiveisNaCopia[0].id),
      "só uma lista veio: ela é atualizada e a outra continua como na cópia");

    // 5) título com código dentro não vira código na página
    const malicioso = '<img src=x onerror="window.invadido=1"><script>window.invadido=1</scr' + 'ipt>';
    t = await abrirComVideos(page, w => { w.fetch = responde({ geradoEm: nova.geradoEm, pastor: { videos: [{ id: "NOVO_VIDEO1", titulo: malicioso, data: '"><b>', referencia: malicioso }] }, pastora: { shorts: [{ id: "NOVO_CURTO1", titulo: malicioso, referencia: malicioso }] } }); });
    assert(!t.w.invadido && !t.d.querySelector('img[src="x"]') && !t.d.querySelector("[data-videos] script") && t.d.body.textContent.includes(malicioso), "título com código dentro aparece como texto, sem virar código");

    // 6) a visita seguinte já abre em dia (lista guardada no aparelho), mesmo antes da resposta chegar
    const lembrado = JSON.stringify({ geradoEm: nova.geradoEm, pastor: nova.pastor, pastora: nova.pastora });
    t = await abrirComVideos(page, w => { w.localStorage.setItem("jc-videos", lembrado); w.fetch = () => new Promise(() => {}); });
    assert([...t.d.querySelectorAll("[data-videos] a[href], a[data-videos]")].some(a => /NOVO_VIDEO1/.test(a.getAttribute("href"))), "visita seguinte: abre direto com a lista guardada no aparelho");
    t = await abrirComVideos(page, w => { w.localStorage.setItem("jc-videos", lembrado.replace("2099-01-01", "2001-01-01")); w.fetch = () => new Promise(() => {}); });
    assert(retrato(t.d) === antes, "lista guardada mais antiga que a cópia do site é deixada de lado");
    t = await abrirComVideos(page, w => { w.localStorage.setItem("jc-videos", lembrado); w.fetch = responde(null, 404); });
    assert(retrato(t.d) === antes && t.w.localStorage.getItem("jc-videos") === null, "se a hospedagem deixa de ter a atualização automática, a página volta para a cópia");
    t = await abrirComVideos(page, w => { w.localStorage.setItem("jc-videos", "{isto não é uma lista"); w.fetch = responde(null, 503); });
    assert(retrato(t.d) === antes && t.errors.length === 0, "lista guardada estragada é ignorada, sem erro");

    // 7) arquivo único e PDF (modo estático): não perguntam nada
    pedidos = [];
    t = await abrirComVideos(page, w => { w.__JC_ESTATICO = true; w.localStorage.setItem("jc-videos", lembrado); w.fetch = (u) => { pedidos.push(u); return responde(nova)(); }; });
    assert(pedidos.length === 0 && ![...t.d.querySelectorAll("[data-videos] a[href], a[data-videos]")].some(a => /NOVO_VIDEO1/.test(a.getAttribute("href"))), "montagem do arquivo único (modo estático): não consulta nada e usa só a cópia");
    pedidos = [];
    t = await abrirComVideos(page, w => { w.__JC_ARQUIVO_UNICO = true; w.localStorage.setItem("jc-videos", lembrado); w.fetch = (u) => { pedidos.push(u); return responde(nova)(); }; });
    assert(pedidos.length === 0 && retrato(t.d) === antes, "arquivo único aberto no navegador: não consulta nada e usa só a cópia");
    base.w.close();
  }
  // páginas sem vídeos não fazem a pergunta
  const pedidos = [];
  const t = await abrirComVideos("sobre.html", w => { w.fetch = (u) => { pedidos.push(u); return responde({})(); }; });
  console.log("▶ sobre.html — vídeos sempre em dia");
  assert(pedidos.length === 0 && t.errors.length === 0, "página sem vídeos não consulta nada");
}

/* Assistir aqui: o cartão abre o vídeo por cima da página, sem sair do site */
async function testarAssistirAqui() {
  for (const { page, seletor } of [{ page: "sermoes.html", seletor: "a.v-short" }]) {
    console.log("▶ " + page + " — assistir aqui");
    const { w, d, errors } = await abrirComVideos(page);
    const clicar = (el, extra) => {
      const ev = new w.MouseEvent("click", Object.assign({ bubbles: true, cancelable: true, button: 0 }, extra || {}));
      el.dispatchEvent(ev);
      return ev;
    };
    const cartao = d.querySelector(seletor);
    assert(cartao && /^https:\/\/www\.youtube\.com\/(watch\?v=|shorts\/)[\w-]{11}$/.test(cartao.getAttribute("href")), "há um cartão de vídeo com o endereço certo no YouTube (" + seletor + ")");
    const id = /(?:v=|shorts\/)([\w-]{11})$/.exec(cartao.getAttribute("href"))[1];
    const cartaoJaECurto = /\/shorts\//.test(cartao.getAttribute("href"));

    const ev = clicar(cartao);
    const janela = d.querySelector(".jc-video");
    const iframe = janela && janela.querySelector("iframe");
    assert(ev.defaultPrevented && janela && iframe, "um toque no cartão abre o vídeo dentro do site (sem sair da página)");
    assert(janela.getAttribute("role") === "dialog" && janela.getAttribute("aria-modal") === "true", "a janela se anuncia como diálogo");
    assert(/^https:\/\/www\.youtube-nocookie\.com\/embed\//.test(iframe.getAttribute("src")) && iframe.getAttribute("src").includes(id) && /autoplay=1/.test(iframe.getAttribute("src")),
      "o vídeo aberto é o do cartão (" + id + "), no youtube-nocookie");
    assert(d.activeElement === janela.querySelector(".jc-video-fechar"), "o foco vai para o botão de fechar");
    assert(janela.querySelector('a[href="' + cartao.getAttribute("href") + '"]'), "há o atalho “Abrir no YouTube” para quem preferir");
    assert(d.documentElement.classList.contains("jc-com-video"), "a página de trás não rola com o vídeo aberto");

    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert(!d.querySelector(".jc-video") && !d.documentElement.classList.contains("jc-com-video"), "a tecla Esc fecha o vídeo");
    assert(d.activeElement === cartao, "ao fechar, o foco volta para o cartão de onde veio");

    const evCtrl = clicar(cartao, { ctrlKey: true });
    assert(!evCtrl.defaultPrevented && !d.querySelector(".jc-video"), "Ctrl+clique continua abrindo no YouTube, em outra aba");
    assert(cartao.getAttribute("target") === "_blank", "o cartão continua sendo um link de verdade (funciona sem o programa)");

    const curto = cartaoJaECurto ? null : d.querySelector("a.v-short");
    if (curto) {
      clicar(curto);
      const alta = d.querySelector(".jc-video--alto iframe");
      assert(alta && alta.getAttribute("src").includes(curto.getAttribute("href").split("/").pop()), "vídeo curto abre na janela alta (formato 9:16)");
      clicar(d.querySelector(".jc-video-fechar"));
      assert(!d.querySelector(".jc-video"), "o botão de fechar também fecha");
    }
    assert(errors.length === 0, "nenhum erro de script" + (errors.length ? " → " + errors[0].slice(0, 200) : ""));
    w.close();
  }
}

/* ▶ Prévia do visual dos Testemunhos (testemunhos.html?previa=1) e a mesma página sem a prévia */
function testarPreviaTestemunhos() {
  const html = ler("testemunhos.html");
  const vc = new VirtualConsole();
  vc.on("jsdomError", () => {});
  const montar = (url) => {
    const dom = new JSDOM(html, { url: url, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole: vc });
    const w = dom.window;
    [...w.document.querySelectorAll("script[src]")].map(s => s.getAttribute("src")).filter(src => !/^https?:/.test(src))
      .forEach(src => { try { w.eval(ler(src)); } catch (e) {} });
    return w;
  };

  console.log("▶ testemunhos.html?previa=1 (prévia do visual)");
  const w = montar("http://localhost/testemunhos.html?previa=1");
  const d = w.document;
  const exemplos = [...d.querySelectorAll(".v-card--exemplo")];
  assert(exemplos.length >= 3, "prévia: cartões de exemplo aparecem (" + exemplos.length + ")");
  assert(exemplos.every(c => c.tagName !== "A" && c.querySelector(".v-exemplo") && c.querySelector("img")),
    "prévia: cada exemplo é marcado e não abre vídeo nenhum");
  assert(d.querySelector(".previa-aviso") && d.querySelector('meta[name="robots"][content="noindex"]'),
    "prévia: faixa avisando que é exemplo e página fora do Google");
  w.close();

  console.log("▶ testemunhos.html (sem ?previa=1)");
  const normal = montar("http://localhost/testemunhos.html").document;
  assert(normal.querySelectorAll(".v-card--exemplo").length === 0 && !normal.querySelector(".previa-aviso"),
    "sem a prévia, nenhum cartão de exemplo aparece para o visitante");
}

/* Medição configurada: com o código do GA4 preenchido, a tag do Google entra e cada clique
   importante vira evento (é o que o Ad Grants usa para reconhecer o tráfego). */
{
  const dom2 = new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>",
    { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true });
  const w2 = dom2.window;
  w2.eval(ler("assets/site-data.js"));
  w2.SITE_DATA.analytics = { ga4: "G-ABC12DE3FG", ads: "AW-123456789", rotuloConversao: "" };
  w2.eval(ler("assets/analytics.js"));
  const enviados = [];
  const gtag = w2.gtag;
  w2.gtag = function (a, b, c) { enviados.push(a + ":" + b); return gtag(a, b, c); };
  assert(!!w2.document.querySelector('script[src*="googletagmanager.com/gtag/js"]'),
    "medição: com o código do GA4, a tag do Google entra na página");
  const corpo = w2.document.body;
  const criar = (href) => { const a = w2.document.createElement("a"); a.setAttribute("href", href); a.textContent = "botão"; corpo.appendChild(a); return a; };
  criar("https://wa.me/5511940648697").dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  criar("tel:+5511940648697").dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  criar("mailto:contato@jardimcristao.com.br").dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  criar("https://maps.app.goo.gl/oxneXcweUiTopgmt9").dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  criar("https://www.instagram.com/igrejajardim_cristao/").dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  const copiar = w2.document.createElement("button");
  copiar.setAttribute("data-copy", "48.053.320/0001-36"); copiar.textContent = "Copiar chave PIX";
  corpo.appendChild(copiar);
  copiar.dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  ["clique_whatsapp", "clique_telefone", "clique_email", "clique_mapa", "clique_rede_social", "copiar_pix"].forEach(nome => {
    assert(enviados.some(e => e.indexOf("event:" + nome) === 0), "medição: " + nome + " é enviado ao clicar");
  });
}

/* Manifesto do app: nome, ícone 192/512, abertura em tela cheia e ícone 1024 para as lojas */
{
  const man = JSON.parse(ler("manifest.webmanifest"));
  assert(man.name && man.short_name && man.id && man.display === "standalone" && man.start_url,
    "app: o manifesto tem nome, id, tela cheia e página inicial");
  const tamanhos = (man.icons || []).map(i => i.sizes);
  assert(tamanhos.includes("192x192") && tamanhos.includes("512x512"),
    "app: o manifesto tem ícone 192 e 512 (exigência das lojas)");
  assert(fs.existsSync(path.join(ROOT, "assets/icon-1024.png")) &&
    fs.existsSync(path.join(ROOT, "assets/icon-512.png")) &&
    fs.existsSync(path.join(ROOT, "assets/apple-touch-icon.png")),
    "app: os ícones 1024 (Apple), 512 (Play) e do iPhone existem");
}

testarPreviaTestemunhos();

testarVideosSempreEmDia()
  .catch(e => { console.log("   FALHOU — teste dos vídeos sempre em dia parou: " + ((e && e.stack) || e)); failures++; })
  .then(testarAssistirAqui)
  .catch(e => { console.log("   FALHOU — teste do assistir aqui parou: " + ((e && e.stack) || e)); failures++; })
  .then(() => {
    console.log(failures === 0 ? "\nRUNTIME TUDO OK ✅" : "\n" + failures + " FALHAS ❌");
    process.exit(failures ? 1 : 0);
  });
