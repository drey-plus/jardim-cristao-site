/* =========================================================
   MEDIÇÃO DE AUDIÊNCIA E DE CLIQUES (Google Analytics 4 / Google Ads)
   ---------------------------------------------------------
   Nada é carregado se os códigos não estiverem preenchidos em
   assets/site-data.js → analytics (ga4 / ads). Sem código, esta página não fala
   com o Google — é o que a Política de Privacidade promete.

   Com os códigos preenchidos, este arquivo:
     1. carrega o gtag.js do Google (uma vez, para o site inteiro);
     2. conta as visitas (GA4) — “tráfego no site num todo”, por página;
     3. manda um evento a cada clique que importa: WhatsApp, telefone, e-mail,
        mapa, redes sociais e “Copiar chave PIX”. O formulário “Planeje sua
        visita” já avisa sozinho pelo app.js (evento generate_lead);
     4. respeita o “Não rastrear” do navegador (DNT) — com ele ligado, nada roda.

   Quem lê isso no Google: GA4 → Relatórios → Eventos (“clique_whatsapp”,
   “generate_lead”…); no Ads, os eventos marcados como “evento principal”
   viram conversões (veja ANALISE-CLICKS-GOOGLE.md).
   ========================================================= */
(function () {
  "use strict";

  var D = window.SITE_DATA || {};
  var cfg = D.analytics || {};

  function codigo(valor, prefixo) {
    var v = String(valor || "").trim();
    return new RegExp("^" + prefixo + "-[A-Za-z0-9_-]{4,}$").test(v) ? v : "";
  }
  var ga4 = codigo(cfg.ga4, "G");            // ex.: G-XXXXXXXXXX
  var ads = codigo(cfg.ads, "AW");           // ex.: AW-XXXXXXXXX
  var rotuloConversao = String(cfg.rotuloConversao || "").trim();   // ex.: AbC-D_efGh

  /* Sem código configurado, nada de fora é chamado (e o site continua leve). */
  if (!ga4 && !ads) return;
  /* Quem pediu “não rastrear” fica fora. */
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  if (ga4) window.gtag("config", ga4, { anonymize_ip: true });
  if (ads) window.gtag("config", ads);

  var tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga4 || ads);
  document.head.appendChild(tag);

  function enviar(nome, dados) {
    try { window.gtag("event", nome, dados || {}); } catch (erro) {}
  }
  /* Conversão do Ads: só quando a igreja preencher o rótulo no site-data.js.
     Sem ele, os eventos ficam no GA4 e as conversões são importadas de lá. */
  function conversao(nome, dados) {
    enviar(nome, dados);
    if (!ads || !rotuloConversao) return;
    try { window.gtag("event", "conversion", { send_to: ads + "/" + rotuloConversao, event_category: nome }); } catch (erro) {}
  }

  function rotuloDe(el) {
    var t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
    return t.slice(0, 60);
  }
  function redeDe(href) {
    if (/instagram\.com/i.test(href)) return "instagram";
    if (/(youtube\.com|youtu\.be)/i.test(href)) return "youtube";
    if (/tiktok\.com/i.test(href)) return "tiktok";
    return "outra";
  }

  /* Um só ouvinte para o site inteiro: qualquer clique que leve a uma ação da igreja. */
  document.addEventListener("click", function (ev) {
    var alvo = ev.target;
    if (!alvo || !alvo.closest) return;

    var copiar = alvo.closest("[data-copy]");
    if (copiar) { conversao("copiar_pix", { rotulo: rotuloDe(copiar) }); return; }

    var a = alvo.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    var texto = rotuloDe(a);
    if (/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com)/i.test(href)) conversao("clique_whatsapp", { rotulo: texto });
    else if (/^tel:/i.test(href)) conversao("clique_telefone", { rotulo: texto });
    else if (/^mailto:/i.test(href)) conversao("clique_email", { rotulo: texto });
    else if (/(maps\.app\.goo\.gl|google\.[a-z.]+\/maps)/i.test(href)) conversao("clique_mapa", { rotulo: texto });
    else if (/(instagram\.com|youtube\.com|youtu\.be|tiktok\.com)/i.test(href)) enviar("clique_rede_social", { rede: redeDe(href), rotulo: texto });
  }, true);

  /* O formulário “Planeje sua visita” já manda generate_lead (app.js). Aqui só marcamos
     a conversão do Ads, para o evento não ser contado duas vezes no GA4. */
  document.addEventListener("submit", function (ev) {
    if (!ev.target || ev.target.id !== "form-visita") return;
    if (!ads || !rotuloConversao) return;
    try { window.gtag("event", "conversion", { send_to: ads + "/" + rotuloConversao, event_category: "formulario_visita" }); } catch (erro) {}
  });
})();
