#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Gera o PDF "Prévia do site" — o arquivo para enviar à liderança aprovar
(pelo Google Drive, WhatsApp ou e-mail).

O que este programa faz, em ordem:
  1. sobe o site numa porta local temporária (só neste computador);
  2. abre cada página num navegador sem janela (Chromium), no tamanho de um celular,
     e fotografa a página inteira em "telas" — cortando sempre ENTRE blocos,
     nunca no meio de um cartão, de um título ou de um parágrafo;
  3. repete no tamanho de computador (página inicial completa + topo das demais);
  4. monta a capa, o "como ler", a lista "o que é real / o que é sugestão",
     a abertura da parte de computador e o fechamento;
  5. junta tudo em um único PDF dentro da pasta  apresentacao/ .

Como usar (na pasta do site):
    pip install playwright img2pdf pypdf pillow numpy
    python3 -m playwright install chromium
    python3 tools/previa-pdf/gerar_pdf.py

Sempre que o site mudar, rode de novo para ter um PDF atualizado.

✏️  O QUE EDITAR AQUI QUANDO O SITE MUDAR
    - PAGINAS ........ lista das páginas do site (arquivo, título, resumo)
    - DADOS_REAIS .... o que já foi confirmado pela igreja
    - SUGESTOES ...... textos de exemplo que ainda precisam de confirmação
"""
import asyncio
import bisect
import datetime
import functools
import http.server
import io
import json
import os
import socketserver
import sys
import threading
from pathlib import Path
from zoneinfo import ZoneInfo

import img2pdf
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.async_api import async_playwright
from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link
from pypdf.generic import Fit, NameObject, RectangleObject

# ───────────────────────────── Configuração ─────────────────────────────
RAIZ = Path(__file__).resolve().parents[2]            # pasta do site
SAIDA = Path(os.environ.get("PREVIA_SAIDA", RAIZ / "apresentacao" / "jardim-cristao-previa-do-site.pdf"))
TMP = Path(os.environ.get("PREVIA_TMP", "/tmp/previa-pdf"))

IGREJA = "Igreja Evangélica Jardim Cristão"

# arquivo, título no PDF, resumo que aparece no sumário
PAGINAS = [
    ("index.html",       "Início",                  "destaques, cultos, mensagens e depoimentos"),
    ("sobre.html",       "Sobre",                   "Confissão de Fé, história e liderança"),
    ("sermoes.html",     "Mensagens",               "vídeos dos pastores no YouTube"),
    ("eventos.html",     "Agenda",                  "cultos da semana e encontros do mês"),
    ("dizimos-e-ofertas.html", "Dízimos e Ofertas",   "o que cremos, PIX e Jardim Solidário"),
    ("contato.html",     "Contato",                 "endereço, mapa, WhatsApp e visita"),
    ("privacidade.html", "Política de Privacidade", "como os dados são tratados (LGPD)"),
    ("termos.html",      "Termos de Uso",           "regras de uso do site"),
]

# O que JÁ É dado real, fornecido pela igreja ou tirado dos canais oficiais dela
DADOS_REAIS = [
    "Nome, logo, cores e a frase “Um lugar de fé, cura e restauração”",
    "CNPJ, endereço, WhatsApp e redes sociais",
    "Horários dos cultos: domingos 10h e 18h; quartas e sextas 19h30",
    "Chave PIX (CNPJ) e QR code — conferido: é o mesmo dos destaques do Instagram",
    "Os 8 depoimentos e a foto do altar",
    "Vídeos: títulos, capas e datas vêm dos canais dos pastores no YouTube; no site publicado, os vídeos novos entram sozinhos",
    "Fotos dos pastores: são as fotos de perfil dos canais deles no YouTube",
    "Jardim Solidário: o nome, a frase “A natureza de Deus é inclinada a doar!” e a descrição do trabalho com moradores de rua (na Agenda)",
    "Confissão de Fé: visão teológica, missão, visão, valores e os 12 artigos — texto da igreja, palavra por palavra",
]

# Textos escritos como SUGESTÃO/EXEMPLO — precisam de confirmação.  (arquivo da página, texto)
SUGESTOES = [
    ("sobre.html",       "a história da igreja e a lista “O que esperar de um domingo”."),
    ("eventos.html",     "os dias dos encontros mensais (Santa Ceia no 1º domingo e Jardim Solidário no 2º sábado) e o texto sobre o batismo."),
    ("dizimos-e-ofertas.html", "os dois parágrafos depois do artigo 9, o que se diz sobre prestação de contas (inclusive “registrado na prestação de contas mensal”) e o horário da secretaria."),
    ("contato.html",     "horário da secretaria, as perguntas frequentes e o aviso “Oramos com fé, sem prometer resultados: a oração não substitui o cuidado médico e psicológico”."),
    ("index.html",       "a descrição do Jardim Solidário (o que faz e como participar). Versículo do dia: sete versículos na tradução Almeida, de domínio público — indicar outros versículos ou outra tradução, se preferirem."),
    ("privacidade.html", "esta e os Termos de Uso são modelos — vale a revisão de quem cuida da parte jurídica (inclusive o item 6 dos Termos, “Fé, oração e testemunhos”)."),
]

# Medidas (em "px de site"): toda página do PDF tem a mesma largura de um celular
LARG = 390                         # largura da página do PDF, em px de site
PT_POR_PX = 0.75                   # 1 px de site = 0,75 pt no PDF
CEL = dict(vw=390, vh=844, dpr=2, mobile=True, max_h=1180, min_h=520, max_unit=900)
PC = dict(vw=1366, vh=900, dpr=1.25, mobile=False, max_h=1000, min_h=480, max_unit=760)
PC_TOPO = 900                      # nas páginas internas, mostra só a 1ª tela do computador

COR = dict(safira="#0A2240", safira2="#134077", azul="#1B4F8F", folha="#86C505", ambar="#F0A23A",
           tinta="#0F1E33", suave="#6B7890", faixa="#EEF1F6", linha="#D5DBE5", claro="#AFC4E0")

FONTE_DO_SITE = RAIZ / "assets" / "fonts" / "montserrat.woff2"      # a mesma letra do site (Montserrat)


# ───────────────────────────── Utilidades ─────────────────────────────
def log(*a):
    print(*a, flush=True)


@functools.lru_cache(maxsize=None)
def fonte(peso, tamanho):
    """Letra do site no peso pedido (500 = normal, 700 = negrito, 800 = bem forte)."""
    try:
        f = ImageFont.truetype(str(FONTE_DO_SITE), max(6, round(tamanho)))
        f.set_variation_by_axes([peso])
        return f
    except Exception:                      # Pillow sem suporte a esta fonte: usa a letra padrão
        return ImageFont.load_default(size=max(6, round(tamanho)))


def subir_site():
    """Servidor local só para as fotos (127.0.0.1, porta livre escolhida pelo sistema)."""
    class Quieto(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    class Servidor(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True
    srv = Servidor(("127.0.0.1", 0), functools.partial(Quieto, directory=str(RAIZ)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


# ───────────────────────────── 1) Fotografar o site ─────────────────────────────
MEDIR_JS = r"""
() => {
  const H = Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const W = document.documentElement.clientWidth;
  const sy = window.scrollY;
  const visivel = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') return null;
    if (el.closest('#mobile-menu')) return null;
    const r = el.getBoundingClientRect();
    return (r.width < 2 || r.height < 2) ? null : [Math.floor(r.top + sy), Math.ceil(r.bottom + sy)];
  };
  // divisas entre seções (os melhores lugares para cortar)
  const divisas = new Set();
  const addD = (y) => { y = Math.round(y); if (y > 0 && y < H) divisas.add(y); };
  const main = document.querySelector('main');
  if (main) for (const el of main.children) { const r = el.getBoundingClientRect(); if (r.height > 0) { addD(r.top + sy); addD(r.bottom + sy); } }
  const rodape = document.querySelector('footer');
  if (rodape) addD(rodape.getBoundingClientRect().top + sy);
  // blocos que não devem ser cortados ao meio
  const selBlocos = 'img,svg,picture,video,canvas,iframe,h1,h2,h3,h4,h5,h6,p,li,dt,dd,blockquote,figure,figcaption,tr,address,' +
    'button,input,textarea,select,label,summary,a.btn,.btn,[class*="card"],.chip,.tag,.event-row,.testi,.time-row,.date-badge,' +
    '.note-box,.avatar,.icon-orb,.crumbs,.pix-key,.acoes,.dir-btns,.app-feats,.cta-actions,.legal-inner,.f-brand,.eyebrow,' +
    '.slide,.tile,.atalho,.v-item,.v-short,.agenda-item,.agenda-pe,.quem-texto,.fatos,.solid-destaque,.pastor,.app-band,' +
    '.endereco,.mapa,.player,.canal,.sec-head,.social-row,.subnav,.times-card,.reg-table,.artigo,.cita-fe,.quem-missao';
  const blocos = [];
  for (const el of document.querySelectorAll(selBlocos)) { const r = visivel(el); if (r) blocos.push(r); }
  // títulos: ficam "colados" ao bloco que vem logo abaixo
  const titulos = [];
  for (const el of document.querySelectorAll('h1,h2,.prose h3,.sec-head,.section-head,.f-title,.eyebrow,.crumbs,label,.cita-fe figcaption')) {
    const r = visivel(el); if (r) titulos.push(r);
  }
  return {H, W, divisas: [...divisas].sort((a, b) => a - b), blocos, titulos};
}
"""


def planejar_cortes(m, max_h, min_h, max_unit):
    """Decide onde cortar a página em telas.
    Preferência: 1º entre seções; 2º em espaços vazios entre blocos; nunca no meio de um bloco pequeno.
    Perto do fim, equilibra as duas últimas telas para não sobrar um 'restinho'."""
    H = m["H"]
    proibido = bytearray(H + 2)
    for topo, base in m["blocos"]:
        if base - topo <= max_unit:
            for y in range(max(0, topo + 1), min(H, base)):
                proibido[y] = 1
    topos = sorted(t for t, _ in m["blocos"])
    for topo, base in m["titulos"]:
        i = bisect.bisect_left(topos, base - 2)
        if i < len(topos) and topos[i] - base <= 90:           # existe um bloco logo abaixo do título
            for y in range(max(0, topo + 1), min(H, topos[i] + 3)):
                proibido[y] = 1
    divisas = [d for d in m["divisas"] if not proibido[d]]

    def vazios(lo, hi):
        """Meio de cada espaço vazio (>= 6px) entre lo e hi."""
        achados, y = [], hi
        while y >= lo:
            if not proibido[y]:
                y2 = y
                while y2 - 1 >= lo and not proibido[y2 - 1]:
                    y2 -= 1
                if y - y2 >= 6:
                    achados.append((y + y2) // 2)
                y = y2 - 1
            else:
                y -= 1
        return achados

    cortes, tipos, ini = [0], [], 0
    while H - ini > max_h * 1.12:
        resta = H - ini
        if resta <= 2 * max_h:                                 # faltam só duas telas: corta perto do meio
            lo = max(ini + min_h, H - int(max_h * 1.12))
            hi = min(ini + max_h, H - int(min_h * 0.7))
            alvo = ini + resta // 2
            escolher = lambda c: min(c, key=lambda y: abs(y - alvo))
        else:
            lo, hi = ini + min_h, ini + max_h
            escolher = max
        if hi < lo:
            lo, hi = ini + min_h, min(ini + max_h, H - 1)
        cand = [d for d in divisas if lo <= d <= hi]
        if cand:
            corte, tipo = escolher(cand), "seção"
        else:
            v = vazios(lo, hi)
            if not v:                                          # nada limpo no trecho ideal: aceita uma tela mais curta
                curto = ini + int(min_h * 0.5)
                v = [d for d in divisas if curto <= d < lo] or vazios(curto, lo)
                escolher = max
            corte, tipo = (escolher(v), "espaço") if v else (hi, "forçado")
        cortes.append(corte); tipos.append(tipo); ini = corte
    cortes.append(H); tipos.append("fim")
    return cortes, tipos


async def preparar(pg, url, folha=True):
    await pg.goto(url, wait_until="networkidle", timeout=60000)
    if folha:
        # “modo folha” (definido no CSS do site): carrossel e trilhos aparecem inteiros, um item após o outro
        await pg.evaluate("document.documentElement.classList.add('modo-folha')")
    # rola a página inteira para carregar as imagens "preguiçosas" e volta ao topo
    await pg.evaluate("""async () => {
        const H = document.documentElement.scrollHeight;
        for (let y = 0; y < H; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
        window.scrollTo(0, 0);
        document.querySelectorAll('img[loading="lazy"]').forEach(i => i.loading = 'eager');
        await Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
        await document.fonts.ready;
    }""")
    await pg.wait_for_timeout(350)
    return await pg.evaluate("[...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute('src'))")


async def fotografar(navegador, base, arquivos, cfg, pasta, so_topo=None, folha=True):
    """Devolve {arquivo: [ {arq, h, corte} ... ]} com as telas de cada página."""
    pasta.mkdir(parents=True, exist_ok=True)
    ctx = await navegador.new_context(viewport={"width": cfg["vw"], "height": cfg["vh"]}, device_scale_factor=cfg["dpr"],
                                      is_mobile=cfg["mobile"], has_touch=cfg["mobile"], reduced_motion="reduce",
                                      service_workers="block", locale="pt-BR")
    pg = await ctx.new_page()
    problemas, resultado = [], {}
    pg.on("pageerror", lambda e: problemas.append("erro de script: " + str(e)[:160]))
    # /api/videos (vídeos sempre em dia) só existe no site publicado na Vercel: aqui a página usa a cópia guardada, e isso não é problema
    pg.on("response", lambda r: problemas.append(f"HTTP {r.status} em {r.url[:110]}") if r.status >= 400 and not r.url.endswith("/api/videos") else None)
    for arq in arquivos:
        quebradas = await preparar(pg, f"{base}/{arq}", folha)
        if quebradas:
            problemas.append(f"{arq}: imagens que não carregaram: {quebradas}")
        m = await pg.evaluate(MEDIR_JS)
        if so_topo:
            cortes, tipos = [0, min(so_topo, m["H"])], ["topo"]
        else:
            cortes, tipos = planejar_cortes(m, cfg["max_h"], cfg["min_h"], cfg["max_unit"])
        telas = []
        for i in range(len(cortes) - 1):
            y0, y1 = cortes[i], cortes[i + 1]
            f = pasta / f"{arq[:-5]}-{i + 1:02d}.png"
            await pg.screenshot(path=str(f), full_page=True, clip={"x": 0, "y": y0, "width": m["W"], "height": y1 - y0})
            telas.append({"arq": str(f), "h": y1 - y0, "corte": tipos[i]})
        resultado[arq] = telas
        forc = sum(1 for t in telas if t["corte"] == "forçado")
        log(f"   {arq:18s} {m['H']:6d}px de altura → {len(telas):2d} tela(s)" + (f"  ⚠ {forc} corte(s) forçado(s)" if forc else ""))
    await ctx.close()
    for p in sorted(set(problemas)):
        log("   ⚠", p)
    return resultado, problemas


# ───────────────────────────── 2) Montar cada página do PDF ─────────────────────────────
def faixa_simples(larg_px, k, negrito, resto, direita):
    """Faixa fina no topo de cada tela: nome da página, nº da tela e nº da página do PDF."""
    h = round(24 * k)
    im = Image.new("RGB", (larg_px, h), COR["faixa"])
    d = ImageDraw.Draw(im)
    fb, fr = fonte(700, 10 * k), fonte(500, 10 * k)
    x, meio = round(16 * k), h / 2 - 0.5 * k
    d.text((x, meio), negrito, font=fb, fill="#22324D", anchor="lm")
    x += d.textlength(negrito, font=fb) + round(7 * k)
    d.text((x, meio), resto, font=fr, fill=COR["suave"], anchor="lm")
    d.text((larg_px - round(14 * k), meio), direita, font=fb, fill="#22324D", anchor="rm")
    d.rectangle([0, 0, round(4 * k) - 1, h], fill=COR["folha"])
    d.rectangle([0, h - max(1, round(0.5 * k)), larg_px, h], fill=COR["linha"])
    return im


def faixa_capitulo(larg_px, k, sobretitulo, titulo, direita):
    """Faixa alta, escura, que marca o começo de uma nova página do site."""
    h = round(60 * k)
    im = Image.new("RGB", (larg_px, h), COR["safira"])
    d = ImageDraw.Draw(im)
    d.text((round(18 * k), round(19 * k)), sobretitulo, font=fonte(700, 9 * k), fill=COR["claro"], anchor="lm")
    d.text((round(18 * k), round(38 * k)), titulo, font=fonte(800, 18 * k), fill="#FFFFFF", anchor="lm")
    fp = fonte(700, 10 * k)
    tw = d.textlength(direita, font=fp)
    px, py = round(10 * k), round(6 * k)
    x1, yc = larg_px - round(16 * k), round(30 * k)
    d.rounded_rectangle([x1 - tw - 2 * px, yc - round(11 * k), x1, yc + round(11 * k)], radius=round(11 * k), fill=COR["folha"])
    d.text((x1 - px, yc - 0.5 * k), direita, font=fp, fill=COR["safira"], anchor="rm")
    d.rectangle([0, h - round(3 * k), larg_px, h], fill=COR["folha"])
    return im


def esmaecer_base(im, px):
    """Clareia a parte de baixo (indica que a página continua)."""
    a = np.asarray(im, dtype=np.float32)
    px = min(px, im.height // 3)
    rampa = np.linspace(0, 1, px, dtype=np.float32) ** 1.6
    a[-px:] = a[-px:] * (1 - rampa[:, None, None]) + 255 * rampa[:, None, None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGB")


def codificar(im):
    """Escolhe o formato mais leve sem perder nitidez:
    telas 'chapadas' (texto, cartões) → PNG de 256 cores (letras perfeitas);
    telas com foto ou degradê → JPEG."""
    a = np.asarray(im, dtype=np.int16)
    q = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    dif = a - np.asarray(q.convert("RGB"), dtype=np.int16)
    mse = float((dif.astype(np.float32) ** 2).mean())
    psnr = 99.0 if mse == 0 else 10 * np.log10(65025 / mse)
    fora = float((np.abs(dif).max(axis=2) > 24).mean())
    bio = io.BytesIO()
    if psnr >= 52 and fora <= 0.0003:
        q.save(bio, "PNG", optimize=True)
        return bio.getvalue(), "png"
    im.save(bio, "JPEG", quality=82, subsampling=2, optimize=True)
    return bio.getvalue(), "jpg"


def montar(tela, faixa, esmaecer=False):
    im = Image.open(tela["arq"]).convert("RGB")
    if esmaecer:
        im = esmaecer_base(im, round(im.width * 0.085))
    pagina = Image.new("RGB", (im.width, faixa.height + im.height), "#FFFFFF")
    pagina.paste(faixa, (0, 0))
    pagina.paste(im, (0, faixa.height))
    return codificar(pagina)


# ───────────────────────────── 3) Capa e páginas de texto ─────────────────────────────
CSS_FRENTE = """
@font-face{font-family:Montserrat;font-weight:400 800;src:url('file://%FONTES%/montserrat.woff2') format('woff2')}
@page{margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
html,body{margin:0;padding:0;width:390px;background:#F5F8FC}
body{font-family:Montserrat,Arial,sans-serif;font-weight:500;font-size:13.5px;line-height:1.55;color:#33435C}
section{display:none;width:390px;position:relative;overflow:hidden}
body[data-mostrar="1"] #s1,body[data-mostrar="2"] #s2,body[data-mostrar="3"] #s3,
body[data-mostrar="4"] #s4,body[data-mostrar="5"] #s5{display:block}
h1,h2,h3{font-family:Montserrat,Arial,sans-serif;font-weight:800;color:#12305E;margin:0;letter-spacing:-.02em}
p{margin:0}
b,strong{font-weight:700;color:#0F1E33}

/* capa */
.capa{height:844px;color:#fff;text-align:center;padding:46px 30px 0;
  background:radial-gradient(520px 300px at 88% -6%,rgba(240,162,58,.22),transparent 62%),
             radial-gradient(520px 360px at -12% 108%,rgba(37,99,176,.55),transparent 62%),
             linear-gradient(160deg,#0A2240 0%,#0D3260 55%,#134077 100%)}
.capa .logo{width:196px;display:block;margin:0 auto 26px}
.capa .selo{display:inline-block;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#F8CF85;
  border-radius:999px;padding:7px 16px;font-size:10.5px;font-weight:700;letter-spacing:.15em;text-transform:uppercase;margin:0 0 18px}
.capa h1{color:#fff;font-size:33px;line-height:1.13;margin:0 0 14px}
.capa h1 span{color:#F8CF85}
.capa .sub{font-size:14.5px;line-height:1.55;color:rgba(245,248,252,.86);max-width:312px;margin:0 auto 10px}
.capa .data{font-size:11.5px;color:#AFC4E0;letter-spacing:.03em;margin:0 0 26px}
.capa .fone{width:240px;margin:0 auto;border:7px solid #050D19;border-bottom:0;border-radius:36px 36px 0 0;overflow:hidden;
  box-shadow:0 0 0 1.5px rgba(255,255,255,.2);background:#0A2240}
.capa .fone img{display:block;width:100%}

/* páginas claras */
.folha{padding:38px 28px 34px;background:#F5F8FC}
.olho{font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#1B4F8F;margin:0 0 10px}
.folha h2{font-size:28px;line-height:1.14;margin:0 0 14px}
.folha h3{font-size:19px;margin:26px 0 6px}
.traco{width:54px;height:4px;border-radius:9px;background:linear-gradient(90deg,#86C505,#F5B85A);margin:0 0 16px}
.passo{display:flex;gap:13px;align-items:flex-start;margin:0 0 15px}
.passo .n{flex:none;width:28px;height:28px;border-radius:50%;background:#0A2240;color:#fff;font-weight:700;font-size:13px;
  display:flex;align-items:center;justify-content:center;margin-top:1px}
.passo p{font-size:14px;line-height:1.5}
.aviso{background:#FFF4DF;border:1px solid #F1D29A;border-radius:14px;padding:12px 14px;font-size:13px;line-height:1.5;color:#5E4508;margin:20px 0 0}
.aviso b{color:#4A3500}
.sum{margin:0;padding:0;list-style:none;border-top:1px solid #DCE4F0}
.sum li{display:flex;align-items:center;gap:11px;padding:9px 0;border-bottom:1px solid #DCE4F0}
.sum .n{flex:none;width:24px;height:24px;border-radius:50%;border:1.5px solid #1B4F8F;color:#1B4F8F;font-size:11.5px;font-weight:700;
  display:flex;align-items:center;justify-content:center}
.sum .n.pc{border-color:#5C8A00;color:#5C8A00}
.sum .t{flex:1;min-width:0;line-height:1.25}
.sum .t b{display:block;font-size:14px}
.sum .t small{font-size:11.5px;color:#6B7890}
.sum .p{flex:none;font-size:12.5px;font-weight:700;color:#1B4F8F}
.cartao{background:#fff;border:1px solid #DCE4F0;border-radius:16px;padding:16px 16px 14px 18px;margin:16px 0 0;border-left:5px solid #86C505}
.cartao.ambar{border-left-color:#F0A23A}
.cartao h4{font-family:Montserrat;font-size:13px;font-weight:700;margin:0 0 9px;color:#3E6B00;letter-spacing:.01em}
.cartao.ambar h4{color:#8A5A00}
.cartao ul{margin:0;padding:0;list-style:none}
.cartao li{position:relative;padding:0 0 0 15px;margin:0 0 8px;font-size:12.8px;line-height:1.46}
.cartao li:last-child{margin-bottom:2px}
.cartao li::before{content:"";position:absolute;left:0;top:.56em;width:6px;height:6px;border-radius:50%;background:#86C505}
.cartao.ambar li::before{background:#F0A23A}
.cartao li i{font-style:normal;color:#1B4F8F;font-weight:600;white-space:nowrap}
.rodape{font-size:11.5px;color:#6B7890;margin:22px 0 0;line-height:1.5}

/* abertura da parte "no computador" */
.divisor{padding:34px 28px 30px;color:#fff;
  background:radial-gradient(420px 220px at 92% -10%,rgba(134,197,5,.26),transparent 62%),linear-gradient(150deg,#0A2240,#134077)}
.divisor .olho{color:#F8CF85}
.divisor h2{color:#fff;font-size:28px;margin:0 0 10px}
.divisor p{color:rgba(245,248,252,.86);font-size:14px}
"""


def html_frente(ctx):
    """ctx: dicionário com os números de página já calculados."""
    def pags(arq):
        a, b = ctx["faixa_pag"][arq]
        return f"pág. {a}" if a == b else f"págs. {a}–{b}"
    titulo = {a: t for a, t, _ in PAGINAS}
    sumario = "".join(
        f'<li class="lk" data-alvo="{ctx["faixa_pag"][arq][0]}"><span class="n">{i}</span>'
        f'<span class="t"><b>{tit}</b><small>{resumo}</small></span><span class="p">pág. {ctx["faixa_pag"][arq][0]}</span></li>'
        for i, (arq, tit, resumo) in enumerate(PAGINAS, 1))
    sumario += (f'<li class="lk" data-alvo="{ctx["pag_pc"]}"><span class="n pc">▸</span><span class="t"><b>No computador</b>'
                f'<small>amostra do site numa tela grande</small></span><span class="p">pág. {ctx["pag_pc"]}</span></li>')
    reais = "".join(f"<li>{t}</li>" for t in DADOS_REAIS)
    sugest = "".join(f"<li><b>{titulo[arq]}</b> <i>({pags(arq)})</i>: {txt}</li>" for arq, txt in SUGESTOES)
    return f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Prévia do site</title>
<style>{CSS_FRENTE.replace('%FONTES%', str(FONTE_DO_SITE.parent))}</style></head><body data-mostrar="1">

<section id="s1" class="capa">
  <img class="logo" src="file://{RAIZ}/assets/logo-branco.png" alt="">
  <p class="selo">Prévia para aprovação</p>
  <h1>O novo site da<br>Igreja Evangélica<br><span>Jardim Cristão</span></h1>
  <p class="sub">Todas as telas do site, do jeito que aparecem no celular — e, no final, uma amostra de como fica no computador.</p>
  <p class="data">{ctx["data"]} · o site ainda não está no ar</p>
  <div class="fone"><img src="file://{ctx["img_capa"]}" alt=""></div>
</section>

<section id="s2" class="folha">
  <p class="olho">Antes de começar</p>
  <h2>Como ler esta prévia</h2>
  <div class="traco"></div>
  <div class="passo"><span class="n">1</span><p><b>O site ainda não está no ar.</b> Este arquivo é só para a sua avaliação — nada aqui é público.</p></div>
  <div class="passo"><span class="n">2</span><p><b>Cada página deste PDF é uma tela do site</b>, na ordem em que o visitante vê no celular. São as {len(PAGINAS)} partes do site (Início, Sobre, Mensagens…), de cima a baixo.</p></div>
  <div class="passo"><span class="n">3</span><p><b>Quer mudar alguma coisa?</b> Anote o número da página do PDF (aparece na faixa do topo de cada tela) e o que deseja alterar.</p></div>
  <div class="passo"><span class="n">4</span><p><b>No site, algumas partes deslizam.</b> Os destaques do topo passam um de cada vez e os depoimentos correm para o lado. Aqui eles aparecem todos, um abaixo do outro, para você ver o conteúdo inteiro.</p></div>
  <p class="aviso"><b>Atenção:</b> parte dos textos é sugestão e precisa da sua confirmação. A lista completa está na <b>página 3</b>.</p>
  <h3>O que tem no site</h3>
  <ul class="sum">{sumario}</ul>
</section>

<section id="s3" class="folha">
  <p class="olho">Antes de aprovar</p>
  <h2>O que já é real e o que é sugestão</h2>
  <div class="traco"></div>
  <p>Para o site ficar completo, vários textos foram escritos como sugestão. Eles precisam ser <b>confirmados ou corrigidos pela liderança</b> antes de o site ir ao ar.</p>
  <div class="cartao"><h4>✓ Já são dados reais da igreja</h4><ul>{reais}</ul></div>
  <div class="cartao ambar"><h4>✎ Sugestões de texto — confirmar ou corrigir</h4><ul>{sugest}</ul></div>
  <p class="rodape">Com as informações corretas em mãos, os textos são ajustados antes de o site ir ao ar.</p>
</section>

<section id="s4" class="divisor">
  <p class="olho">Amostra</p>
  <h2>No computador</h2>
  <p>O mesmo site numa tela grande: a página inicial completa e o topo das outras páginas. O conteúdo é o mesmo que você acabou de ver.</p>
</section>

<section id="s5" class="folha">
  <p class="olho">Fim da prévia</p>
  <h2>E agora?</h2>
  <div class="traco"></div>
  <div class="passo"><span class="n">1</span><p><b>Diga o que achou.</b> Está aprovado? Quer ajustar algo? Basta citar o número da página.</p></div>
  <div class="passo"><span class="n">2</span><p><b>Confira os textos sugeridos</b> (lista na página 3) e envie as informações corretas.</p></div>
  <div class="passo"><span class="n">3</span><p><b>Depois dos ajustes, o site vai ao ar</b> — pronto para receber visitantes.</p></div>
  <p class="rodape">{IGREJA} · Rua José Maria Lisboa, 283 — Jardim Paulista, São Paulo</p>
</section>
</body></html>"""


async def gerar_frente(navegador, ctx):
    """Gera um PDF (vetorial, texto nítido) para cada página de texto. Devolve caminhos, alturas e áreas clicáveis do sumário."""
    arq_html = TMP / "frente.html"
    arq_html.write_text(html_frente(ctx), encoding="utf-8")
    c = await navegador.new_context(viewport={"width": LARG, "height": 844}, device_scale_factor=2)
    pg = await c.new_page()
    await pg.goto(arq_html.as_uri(), wait_until="load")
    await pg.evaluate("document.fonts.ready")
    saida = {}
    for n in range(1, 6):
        fundo = "#0A2240" if n in (1, 4) else "#F5F8FC"
        await pg.evaluate(f"document.body.dataset.mostrar = '{n}'; "
                          f"document.documentElement.style.background = document.body.style.background = '{fundo}'")
        h = await pg.evaluate(f"Math.ceil(document.getElementById('s{n}').getBoundingClientRect().height)")
        links = await pg.evaluate(f"""[...document.querySelectorAll('#s{n} .lk')].map(e => {{
            const r = e.getBoundingClientRect(); return {{alvo: +e.dataset.alvo, x0: r.left, y0: r.top, x1: r.right, y1: r.bottom}}; }})""")
        f = TMP / f"frente-{n}.pdf"
        await pg.pdf(path=str(f), width=f"{LARG}px", height=f"{h}px", print_background=True, page_ranges="1",
                     margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        await pg.screenshot(path=str(TMP / f"frente-{n}.png"), clip={"x": 0, "y": 0, "width": LARG, "height": h})
        saida[n] = {"pdf": f, "h": h, "links": links}
    await c.close()
    return saida


# ───────────────────────────── 4) Juntar tudo ─────────────────────────────
async def principal():
    TMP.mkdir(parents=True, exist_ok=True)
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    srv, base = subir_site()
    arquivos = [a for a, _, _ in PAGINAS]
    titulo = {a: t for a, t, _ in PAGINAS}
    hoje = datetime.datetime.now(ZoneInfo("America/Sao_Paulo"))
    meses = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
    data = f"{hoje.day} de {meses[hoje.month - 1]} de {hoje.year}"

    async with async_playwright() as p:
        nav = await p.chromium.launch(args=["--no-sandbox"])
        log("① Fotografando o site no celular…")
        cel, prob1 = await fotografar(nav, base, arquivos, CEL, TMP / "cel")
        log("② Fotografando o site no computador…")
        # no computador o site é fotografado como ele é (o conteúdo inteiro já apareceu na parte do celular)
        pc_home, prob2 = await fotografar(nav, base, arquivos[:1], PC, TMP / "pc", folha=False)
        pc_topo, prob3 = await fotografar(nav, base, arquivos[1:], PC, TMP / "pc-topo", so_topo=PC_TOPO, folha=False)

        # numeração: capa(1) · como ler(2) · real x sugestão(3) · telas do celular · abertura "computador" · telas do computador · fim
        FRENTE = 3
        n_cel = sum(len(v) for v in cel.values())
        faixa_pag, pag = {}, FRENTE + 1
        for a in arquivos:
            faixa_pag[a] = (pag, pag + len(cel[a]) - 1)
            pag += len(cel[a])
        pag_pc = FRENTE + n_cel + 1
        pc = {**pc_home, **pc_topo}
        n_pc = sum(len(v) for v in pc.values())
        total = FRENTE + n_cel + 1 + n_pc + 1

        log("③ Montando as páginas…")
        # imagem do celular para a capa (parte de cima da página inicial)
        capa = Image.open(cel[arquivos[0]][0]["arq"]).convert("RGB")
        capa = capa.crop((0, 0, capa.width, min(capa.height, round(capa.width * 1.9))))
        img_capa = TMP / "capa-fone.jpg"
        capa.save(img_capa, "JPEG", quality=86, subsampling=0)

        ctx = dict(faixa_pag=faixa_pag, pag_pc=pag_pc, data=data, img_capa=str(img_capa), total=total)
        frente = await gerar_frente(nav, ctx)
        await nav.close()
    srv.shutdown()

    # telas do celular
    blobs_cel, formatos = [], {"png": 0, "jpg": 0}
    pag = FRENTE
    for i, a in enumerate(arquivos, 1):
        n = len(cel[a])
        for j, tela in enumerate(cel[a], 1):
            pag += 1
            k = Image.open(tela["arq"]).width / LARG
            if j == 1:
                fx = faixa_capitulo(round(LARG * k), k, f"PARTE {i} DE {len(arquivos)}", titulo[a], f"pág. {pag}")
            else:
                fx = faixa_simples(round(LARG * k), k, titulo[a], f"tela {j} de {n}", f"pág. {pag}")
            dados, fmt = montar(tela, fx, esmaecer=(tela["corte"] == "forçado"))
            blobs_cel.append(dados); formatos[fmt] += 1
    # telas do computador
    blobs_pc = []
    pag = pag_pc
    for a in arquivos:
        n = len(pc[a])
        for j, tela in enumerate(pc[a], 1):
            pag += 1
            k = Image.open(tela["arq"]).width / LARG
            if j == 1:
                sobre = "NO COMPUTADOR" if n > 1 else "NO COMPUTADOR · TOPO DA PÁGINA"
                fx = faixa_capitulo(round(LARG * k), k, sobre, titulo[a], f"pág. {pag}")
            else:
                fx = faixa_simples(round(LARG * k), k, titulo[a], f"no computador · tela {j} de {n}", f"pág. {pag}")
            dados, fmt = montar(tela, fx, esmaecer=(tela["corte"] in ("forçado", "topo")))
            blobs_pc.append(dados); formatos[fmt] += 1

    larg_pt = LARG * PT_POR_PX
    leiaute = lambda w, h, dpi: (larg_pt, larg_pt * h / w, larg_pt, larg_pt * h / w)
    (TMP / "cel.pdf").write_bytes(img2pdf.convert(blobs_cel, layout_fun=leiaute))
    (TMP / "pc.pdf").write_bytes(img2pdf.convert(blobs_pc, layout_fun=leiaute))

    log("④ Juntando o PDF…")
    w = PdfWriter()
    topo_frente = {}

    def juntar_frente(n):
        """Acrescenta uma página de texto recortada na medida exata (largura igual à das telas)."""
        pg = PdfReader(str(frente[n]["pdf"])).pages[0]
        topo = float(pg.mediabox.top)
        caixa = RectangleObject([0, topo - frente[n]["h"] * PT_POR_PX, larg_pt, topo])
        for nome in ("/MediaBox", "/CropBox", "/TrimBox", "/BleedBox", "/ArtBox"):
            pg[NameObject(nome)] = caixa
        w.add_page(pg)
        topo_frente[n] = topo

    for n in (1, 2, 3):
        juntar_frente(n)
    w.append(PdfReader(str(TMP / "cel.pdf")), import_outline=False)
    juntar_frente(4)
    w.append(PdfReader(str(TMP / "pc.pdf")), import_outline=False)
    juntar_frente(5)
    assert len(w.pages) == total, (len(w.pages), total)

    # marcadores (índice lateral nos leitores que mostram)
    w.add_outline_item(title="Capa", page_number=0)
    w.add_outline_item(title="Como ler esta prévia", page_number=1)
    w.add_outline_item(title="O que já é real e o que é sugestão", page_number=2)
    pai = w.add_outline_item(title="O site no celular", page_number=FRENTE)
    for i, a in enumerate(arquivos, 1):
        w.add_outline_item(title=f"{i}. {titulo[a]}", page_number=faixa_pag[a][0] - 1, parent=pai)
    pai_pc = w.add_outline_item(title="No computador", page_number=pag_pc - 1)
    pag = pag_pc
    for a in arquivos:
        w.add_outline_item(title=titulo[a], page_number=pag, parent=pai_pc)
        pag += len(pc[a])
    w.add_outline_item(title="E agora?", page_number=total - 1)

    # sumário clicável (página 2)
    t2 = topo_frente[2]
    for lk in frente[2]["links"]:
        alvo = lk["alvo"] - 1
        topo_alvo = float(w.pages[alvo].mediabox.top)
        w.add_annotation(page_number=1, annotation=Link(
            rect=(lk["x0"] * PT_POR_PX, t2 - lk["y1"] * PT_POR_PX, lk["x1"] * PT_POR_PX, t2 - lk["y0"] * PT_POR_PX),
            border=[0, 0, 0], target_page_index=alvo, fit=Fit.fit_horizontally(top=topo_alvo)))

    w.add_metadata({
        "/Title": "Prévia do site — Igreja Evangélica Jardim Cristão",
        "/Author": IGREJA,
        "/Subject": "Prévia do novo site, para aprovação da liderança",
        "/Keywords": "site, prévia, aprovação, Jardim Cristão",
        "/Creator": "tools/previa-pdf/gerar_pdf.py",
    })
    w.page_layout = "/OneColumn"          # rolagem contínua nos leitores que respeitam
    w.page_mode = "/UseNone"
    with open(SAIDA, "wb") as f:
        w.write(f)

    # conferência final
    r = PdfReader(str(SAIDA))
    largs = {round(float(pg.mediabox.width), 2) for pg in r.pages}
    alts = [float(pg.mediabox.height) / PT_POR_PX for pg in r.pages]
    resumo = dict(arquivo=str(SAIDA), paginas=len(r.pages), bytes=SAIDA.stat().st_size, larguras_pt=sorted(largs),
                  altura_px_min=round(min(alts)), altura_px_max=round(max(alts)), telas_celular=n_cel, telas_computador=n_pc,
                  formatos=formatos, sumario=faixa_pag, pag_computador=pag_pc, data=data,
                  problemas=sorted(set(prob1 + prob2 + prob3)))
    (TMP / "resumo.json").write_text(json.dumps(resumo, ensure_ascii=False, indent=1))
    log(f"\n✅ PDF pronto: {SAIDA}")
    log(f"   {len(r.pages)} páginas · {SAIDA.stat().st_size / 1048576:.1f} MB · {n_cel} telas de celular + {n_pc} de computador "
        f"({formatos['png']} em PNG, {formatos['jpg']} em JPEG)")
    if resumo["problemas"]:
        log("   ⚠ problemas encontrados ao abrir o site:", resumo["problemas"])
    return resumo


if __name__ == "__main__":
    asyncio.run(principal())
