#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Testa o ARQUIVO ÚNICO (site-em-arquivo-unico/index.html) em navegadores de verdade.

O gerador (gerar.js) já confere o arquivo antes de gravar, mas sem abrir um navegador.
Este teste abre o arquivo nos motores do Chrome (chromium), do Safari (webkit) e do
Firefox, em tela de computador e de celular, e usa o site como uma pessoa usaria.

  1. navegação   abre direto do disco e clica em tudo: menu, rodapé, botão Voltar,
                 "Planeje sua visita", copiar PIX, formulário, menu do celular…
  2. sem scripts como nos visualizadores de arquivo que não rodam JavaScript:
                 todas as páginas têm de aparecer em sequência e os links, funcionar
  3. moldura     dentro de uma moldura isolada (iframe sandbox), como nos painéis de
                 pré-visualização
  4. fidelidade  compara, ponto a ponto, cada página com a mesma página do site normal
                 (precisa de internet: o site normal busca as fontes no Google)

Como usar (na pasta do site):
    pip install playwright pillow numpy
    python3 -m playwright install chromium webkit firefox
    python3 tools/arquivo-unico/testar.py                 (tudo; leva alguns minutos)
    python3 tools/arquivo-unico/testar.py --so chromium   (só um navegador)
    python3 tools/arquivo-unico/testar.py --partes navegacao,sem-scripts
(para testar outro arquivo, defina a variável de ambiente UNICO_ARQUIVO com o caminho dele)

Termina com código 0 se tudo passou e 1 se algo falhou.
"""
import argparse
import asyncio
import functools
import html
import http.server
import io
import os
import re
import shutil
import socketserver
import sys
import tempfile
import threading
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parents[2]
UNICO = Path(os.environ.get("UNICO_ARQUIVO") or RAIZ / "site-em-arquivo-unico" / "index.html").resolve()
MOTORES = ("chromium", "webkit", "firefox")
PARTES = ("navegacao", "sem-scripts", "moldura", "fidelidade")
TELAS = ((1366, False), (390, True))            # (largura, é celular?)

if not UNICO.exists():
    sys.exit(f"Não achei {UNICO}. Gere primeiro:  node tools/arquivo-unico/gerar.js")
FONTE = UNICO.read_text(encoding="utf-8")
PAGINAS = [(m.group(1), html.unescape(m.group(2)))                      # [(id, título da aba)]
           for m in re.finditer(r'<div class="pagina[^"]*" id="[^"]+" data-pagina="([^"]+)" data-titulo="([^"]*)"', FONTE)]
IDS = [p[0] for p in PAGINAS]
TITULO = dict(PAGINAS)
ARQUIVO_DE = {i: ("index" if i == IDS[0] else i) + ".html" for i in IDS}   # página do site normal correspondente

ESTADO = """() => {
  const h = document.documentElement, hd = document.getElementById('site-header'), mm = document.getElementById('mobile-menu');
  // parte do cabeçalho que fica fixa: o menu com ícones (computador) ou a barra azul (celular)
  const menu = hd.querySelector('.nav-links');
  let fixo = (menu && getComputedStyle(menu).display !== 'none' ? menu : hd.querySelector('.topbar') || hd).getBoundingClientRect();
  if (mm && getComputedStyle(mm).position === 'static' && mm.getClientRects().length) fixo = {top: fixo.top, bottom: mm.getBoundingClientRect().bottom};   // sem scripts, no celular: faixa de links
  return {vis: [...document.querySelectorAll('.pagina')].filter(p => getComputedStyle(p).display !== 'none').map(p => p.id),
          titulo: document.title, hash: location.hash, y: Math.round(scrollY),
          ativo: [...hd.querySelectorAll('a.nav-link.is-active')].map(a => a.getAttribute('href').slice(1)),
          sw: h.scrollWidth, cw: h.clientWidth, js: h.classList.contains('js'), menuAberto: mm ? !mm.hidden : null,
          quebradas: [...document.images].filter(i => i.getClientRects().length && (!i.complete || i.naturalWidth === 0)).map(i => i.alt || '(sem nome)'),
          foco: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
          cabTopo: Math.round(fixo.top), altCab: Math.round(fixo.bottom)};
}"""
PAGINAS_DO_MENU = "[...document.querySelectorAll('#site-header a.nav-link')].map(a => a.getAttribute('href').slice(1))"
TOPO_DE = "(id) => Math.round(document.getElementById(id).getBoundingClientRect().top)"


class Relato:
    def __init__(self, nome):
        self.nome, self.falhas, self.n = nome, [], 0

    def ok(self, cond, msg):
        self.n += 1
        if not cond:
            self.falhas.append(msg)
        return bool(cond)

    def fim(self, extra=""):
        print(f"{'✅' if not self.falhas else '❌'} {self.nome}: {self.n - len(self.falhas)}/{self.n} verificações" + (f" · {extra}" if extra else ""), flush=True)
        for f in self.falhas[:12]:
            print("      ✗", f, flush=True)
        return not self.falhas


class Servidor:
    """Servidor local temporário (só neste computador), numa porta livre."""
    def __init__(self, pasta):
        class Quieto(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a):
                pass

        class S(socketserver.ThreadingTCPServer):
            allow_reuse_address = True
            daemon_threads = True
        self.srv = S(("127.0.0.1", 0), functools.partial(Quieto, directory=str(pasta)))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"

    def parar(self):
        self.srv.shutdown()


async def contexto(nav, motor, largura, celular, **extra):
    opc = dict(viewport={"width": largura, "height": 780 if celular else 820}, locale="pt-BR", **extra)
    if celular and motor != "firefox":                 # o Firefox não imita celular; usa-se só a janela estreita
        opc.update(is_mobile=True, has_touch=True)
    return await nav.new_context(**opc)


def vigiar(pg, proprio=("file:", "data:", "blob:", "about:")):
    erros, pedidos = [], []
    pg.on("pageerror", lambda e: erros.append("erro: " + str(e)[:150]))
    pg.on("console", lambda m: erros.append("console: " + m.text[:150]) if m.type == "error" else None)
    pg.on("request", lambda q: pedidos.append(q.url[:90]) if not q.url.startswith(proprio) else None)
    return erros, pedidos


# ───────────────────────────── 1. Navegação ─────────────────────────────
async def navegacao(p, motor, largura, celular):
    r = Relato(f"navegação   {motor:8s} {largura:4d}px")
    nav = await getattr(p, motor).launch()
    pg = await (await contexto(nav, motor, largura, celular)).new_page()
    erros, pedidos = vigiar(pg)
    await pg.goto(UNICO.as_uri(), wait_until="load")
    e = await pg.evaluate(ESTADO)
    inicio = IDS[0]
    no_menu = [x for x in await pg.evaluate(PAGINAS_DO_MENU) if x in IDS]      # o menu também tem atalhos para trechos
    r.ok(e["js"] and e["vis"] == [inicio] and e["hash"] == "" and e["titulo"] == TITULO[inicio], f"abertura: {e['vis']} {e['hash']} {e['titulo'][:30]!r}")
    r.ok(e["ativo"] == [inicio] and e["y"] == 0, f"cabeçalho na abertura: ativo={e['ativo']} y={e['y']}")
    fontes = await pg.evaluate("document.fonts.ready.then(() => [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/\"/g, '')))].sort().join(', '))")
    pedidas = sorted(set(re.findall(r'@font-face\{font-family:"([^"]+)"', FONTE)))
    r.ok(all(f in fontes for f in pedidas), f"fontes embutidas carregadas: [{fontes}] (esperado {pedidas})")

    async def rolar(y):                    # rolagem do TESTE: direta, sem a animação suave do site
        await pg.evaluate("(y) => window.scrollTo({top: y === -1 ? document.documentElement.scrollHeight : y, left: 0, behavior: 'instant'})", y)
        await pg.wait_for_timeout(60)

    async def espera(js, ms=1500):
        try:
            await pg.wait_for_function(js, timeout=ms)
            return True
        except Exception:
            return False

    async def abrir(dest):
        if dest in no_menu:
            if celular:
                await pg.click("#nav-toggle")
                r.ok((await pg.evaluate(ESTADO))["menuAberto"], f"o menu do celular não abriu (indo para {dest})")
                await pg.click(f'#mobile-menu a.m-link[href="#{dest}"]')
            else:
                await pg.click(f'#site-header a.nav-link[href="#{dest}"]')
        else:
            await pg.locator(f'#site-footer a[href="#{dest}"]').first.click()
        await pg.wait_for_timeout(140)
        return await pg.evaluate(ESTADO)

    # todas as páginas, pelo menu e pelo rodapé
    for dest in IDS[1:] + [inicio]:
        e = await abrir(dest)
        r.ok(e["vis"] == [dest], f"{dest}: visível={e['vis']}")
        r.ok(e["titulo"] == TITULO[dest], f"{dest}: título da aba={e['titulo']!r}")
        r.ok(e["hash"] == "#" + dest, f"{dest}: endereço={e['hash']}")
        r.ok(e["y"] == 0, f"{dest}: não começou do topo (y={e['y']})")
        r.ok(e["ativo"] == ([dest] if dest in no_menu else []), f"{dest}: item ativo do menu={e['ativo']}")
        r.ok(e["sw"] <= e["cw"] + 1, f"{dest}: rolagem lateral ({e['sw']} > {e['cw']})")
        r.ok(e["menuAberto"] is False, f"{dest}: o menu do celular ficou aberto")
        await rolar(-1)
        await espera("scrollY > 0")
        e2 = await pg.evaluate(ESTADO)
        r.ok(not e2["quebradas"], f"{dest}: imagens que não carregaram: {e2['quebradas']}")
        r.ok(e2["cabTopo"] == 0 and e2["y"] > 0, f"{dest}: o cabeçalho não ficou fixo no topo ao rolar (topo={e2['cabTopo']}, y={e2['y']})")
    # Voltar e Avançar devolvem a pessoa à altura em que ela estava
    a, b = IDS[1], IDS[-3] if len(IDS) > 3 else IDS[-1]
    await abrir(a); await rolar(1500)
    await abrir(b)
    await pg.go_back(); await pg.wait_for_timeout(250); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [a] and e["hash"] == "#" + a and e["titulo"] == TITULO[a], f"voltar: {e['vis']} {e['hash']}")
    r.ok(abs(e["y"] - 1500) <= 2, f"voltar: não retomou a leitura (y={e['y']}, esperado 1500)")
    await pg.go_forward(); await pg.wait_for_timeout(250); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [b] and e["hash"] == "#" + b and e["y"] == 0, f"avançar: {e['vis']} {e['hash']} y={e['y']}")
    await rolar(700); await pg.go_back(); await pg.wait_for_timeout(250); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [a] and abs(e["y"] - 1500) <= 2, f"voltar de novo: {e['vis']} y={e['y']} (esperado 1500)")
    await pg.go_forward(); await pg.wait_for_timeout(250); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [b] and abs(e["y"] - 700) <= 2, f"avançar de novo: {e['vis']} y={e['y']} (esperado 700)")
    if celular:                            # o botão ✕ fecha o menu sem tirar a pessoa do lugar
        await pg.click("#nav-toggle"); abriu = (await pg.evaluate(ESTADO))["menuAberto"]
        try:
            await pg.click("#nav-toggle", timeout=4000); await pg.wait_for_timeout(120); e = await pg.evaluate(ESTADO)
            r.ok(abriu and e["menuAberto"] is False and e["vis"] == [b] and abs(e["y"] - 700) <= 2, f"fechar o menu pelo ✕: {e['menuAberto']} {e['vis']} y={e['y']}")
        except Exception:
            r.ok(False, "o botão ✕ do menu do celular não pôde ser tocado (está coberto?)")
            await pg.keyboard.press("Escape")          # fecha pelo teclado para o teste poder seguir
    # links que levam a um trecho de OUTRA página (ex.: botão "Planeje sua visita")
    trechos = await pg.evaluate("""() => { const out = {}; for (const a of document.querySelectorAll('.pagina a[href^="#"]')) {
        const alvo = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
        if (!alvo || alvo.hasAttribute('data-pagina') || !a.getClientRects().length && getComputedStyle(a.closest('[data-pagina]')).display !== 'none') continue;
        const de = a.closest('[data-pagina]').id, para = alvo.closest('[data-pagina]').id;
        if (de !== para && !out[alvo.id]) out[alvo.id] = [de, para]; } return out; }""")
    r.ok(len(trechos) >= 1, "não achei nenhum link para um trecho de outra página (era esperado o do formulário de visita)")
    for trecho, (de, para) in trechos.items():
        await abrir(de)
        link = pg.locator(f'#{de} a[href="#{trecho}"]').locator("visible=true")
        if not await link.count():
            continue                       # nesta largura de tela o link fica guardado (ex.: “acesso rápido” só aparece no celular)
        await link.first.click(); await pg.wait_for_timeout(300)
        e = await pg.evaluate(ESTADO); topo = await pg.evaluate(TOPO_DE, trecho)
        r.ok(e["vis"] == [para] and e["hash"] == "#" + trecho and e["titulo"] == TITULO[para], f"link para #{trecho}: {e['vis']} {e['hash']}")
        r.ok(e["altCab"] <= topo <= e["altCab"] + 40, f"link para #{trecho}: parou em y={topo}; devia ficar logo abaixo do cabeçalho ({e['altCab']}px)")
        await pg.go_back(); await pg.wait_for_timeout(250); e = await pg.evaluate(ESTADO)
        r.ok(e["vis"] == [de], f"voltar de #{trecho}: {e['vis']}")
    # atalhos do menu que levam a um trecho de uma página (ex.: “Como chegar”, “Oração”)
    for atalho in [x for x in await pg.evaluate(PAGINAS_DO_MENU) if x not in IDS]:
        await abrir(inicio)
        if celular:
            await pg.click("#nav-toggle"); await pg.click(f'#mobile-menu a.m-link[href="#{atalho}"]')
        else:
            await pg.click(f'#site-header a.nav-link[href="#{atalho}"]')
        await pg.wait_for_timeout(300)
        e = await pg.evaluate(ESTADO); topo = await pg.evaluate(TOPO_DE, atalho)
        dono = await pg.evaluate("(id) => document.getElementById(id).closest('[data-pagina]').id", atalho)
        r.ok(e["vis"] == [dono] and e["hash"] == "#" + atalho and e["menuAberto"] is False, f"atalho #{atalho}: {e['vis']} {e['hash']} menu aberto={e['menuAberto']}")
        r.ok(e["altCab"] <= topo <= e["altCab"] + 40, f"atalho #{atalho}: parou em y={topo}; a parte fixa do cabeçalho vai até {e['altCab']}px")
    # recarregar mantém a página; abrir já num endereço com # funciona; # desconhecido cai no início
    await abrir(a); await pg.reload(wait_until="load"); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [a] and e["titulo"] == TITULO[a], f"recarregar: {e['vis']} {e['titulo'][:30]!r}")
    if trechos:
        trecho, (de, para) = next(iter(trechos.items()))
        await pg.goto("about:blank"); await pg.goto(UNICO.as_uri() + "#" + trecho, wait_until="load"); await pg.wait_for_timeout(250)
        e = await pg.evaluate(ESTADO); topo = await pg.evaluate(TOPO_DE, trecho)
        r.ok(e["vis"] == [para] and e["altCab"] <= topo <= e["altCab"] + 40, f"abrir direto em #{trecho}: {e['vis']} topo={topo}")
    await pg.goto("about:blank"); await pg.goto(UNICO.as_uri() + "#nao-existe", wait_until="load"); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [inicio], f"endereço desconhecido: {e['vis']}")
    # vídeos e carrossel
    if await pg.locator("[data-videos]").count():
        await abrir(inicio)
        v = await pg.evaluate("""() => ({cartoes: document.querySelectorAll('#inicio a.v-card, #inicio a.v-item').length, pontos: document.querySelectorAll('.car-ponto').length,
            links: [...document.querySelectorAll('[data-videos] a[href], a[data-videos]')].every(a => /^https:\\/\\/www\\.youtube\\.com\\/(watch\\?v=|shorts\\/)/.test(a.href))})""")
        r.ok(v["cartoes"] >= 2 and v["links"], f"vídeos da página inicial: {v}")
        if v["pontos"]:
            await pg.click('.car-ponto[data-ir="1"]'); await pg.wait_for_timeout(900)
            c = await pg.evaluate("(() => { const t = document.querySelector('.car-track'); return {i: Math.round(t.scrollLeft / t.clientWidth), y: Math.round(scrollY)}; })()")
            r.ok(c["i"] == 1 and c["y"] == 0, f"carrossel: o 2º ponto não mostrou o 2º destaque {c}")
        botao_video = pg.locator(".player [data-embed-abrir]").first
        if await botao_video.count():
            await abrir(await botao_video.evaluate("b => b.closest('[data-pagina]').id"))
            await pg.evaluate("window.__aberto = null; window.open = (u) => { window.__aberto = String(u); return null; }")
            await botao_video.click(); await pg.wait_for_timeout(250)
            aberto = await pg.evaluate("window.__aberto") or ""
            quadros = await pg.evaluate("document.querySelectorAll('iframe').length")
            # aberto direto do disco, o YouTube não aceita ser mostrado dentro da página: o botão abre o YouTube em outra aba
            r.ok(aberto.startswith("https://www.youtube.com/") and quadros == 0, f"“Assistir aqui” no arquivo do disco: abriu {aberto[:60]!r}, quadros={quadros}")
    # copiar PIX
    botao = pg.locator("[data-copy]").first
    if await botao.count():
        dados = await botao.evaluate("b => ({pagina: b.closest('[data-pagina]').id, texto: b.getAttribute('data-copy'), msg: b.getAttribute('data-copy-msg')})")
        await abrir(dados["pagina"]); await botao.click(); await pg.wait_for_timeout(350)
        msg = (await pg.locator("#" + dados["msg"]).text_content() or "").strip() if dados["msg"] else ""
        r.ok(dados["texto"] in msg, f"copiar PIX: mensagem={msg!r}")
    # formulário → WhatsApp
    form = pg.locator("form").first
    if await form.count():
        await abrir(await form.evaluate("f => f.closest('[data-pagina]').id"))
        zap = await pg.evaluate("(document.querySelector('a[href^=\"https://wa.me/\"]') || {href: ''}).href.split('?')[0]")
        await pg.evaluate("window.__aberto = null; window.open = (u) => { window.__aberto = String(u); return null; }")
        await form.locator("[name=nome]").fill("Maria Teste")
        await form.locator("button[type=submit]").click(); await pg.wait_for_timeout(150)
        aberto = await pg.evaluate("window.__aberto") or ""
        r.ok(zap and aberto.startswith(zap + "?text=") and "Maria%20Teste" in aberto, f"formulário: abriu {aberto[:80]!r}")
    # teclado: "Pular para o conteúdo"; logo leva ao início; outros sites abrem em outra aba
    await abrir(a); await pg.evaluate("document.activeElement && document.activeElement.blur()")
    await pg.locator("a.skip-link").focus(); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(120); e = await pg.evaluate(ESTADO)
    r.ok(e["foco"] == "conteudo" and e["vis"] == [a] and e["hash"] == "#" + a, f"pular para o conteúdo: foco={e['foco']} {e['vis']} {e['hash']}")
    await rolar(0); await pg.click("#site-header a.brand"); await pg.wait_for_timeout(120); e = await pg.evaluate(ESTADO)
    r.ok(e["vis"] == [inicio], f"logo → início: {e['vis']}")
    ext = await pg.evaluate("[...document.querySelectorAll('a[href^=http]')].filter(a => a.target !== '_blank').length")
    r.ok(ext == 0, f"{ext} link(s) para outros sites abririam por cima da prévia")
    r.ok(not erros, f"erros no navegador: {sorted(set(erros))[:3]}")
    r.ok(not pedidos, f"o arquivo pediu algo à internet: {sorted(set(pedidos))[:3]}")
    await nav.close()
    return r.fim()


# ───────────────────────────── 2. Sem scripts ─────────────────────────────
INFO_SEM_JS = """() => {
  const h = document.documentElement, hd = document.getElementById('site-header'), mm = document.getElementById('mobile-menu');
  const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  return {js: h.classList.contains('js'), paginas: [...document.querySelectorAll('.pagina')].filter(vis).map(p => p.id),
    sw: h.scrollWidth, cw: h.clientWidth, altura: h.scrollHeight,
    posCab: getComputedStyle(hd).position, altCab: Math.round(hd.getBoundingClientRect().height),
    videos: document.querySelectorAll('a.v-card, a.v-item, a.v-short').length, slides: [...document.querySelectorAll('.slide')].filter(vis).length,
    navLinks: vis(document.querySelector('.nav-links')), botaoMenu: vis(document.getElementById('nav-toggle')),
    faixa: vis(mm), faixaLinks: mm ? [...mm.querySelectorAll('a.m-link')].filter(vis).length : 0, totalLinks: mm ? mm.querySelectorAll('a.m-link').length : 0,
    soComJs: [...document.querySelectorAll('.so-com-js')].filter(vis).length, forms: [...document.querySelectorAll('form')].filter(vis).length,
    avisos: [...document.querySelectorAll('.so-sem-js')].filter(vis).length, linkAviso: (document.querySelector('.so-sem-js a') || {href: ''}).href,
    quebradas: [...document.images].filter(i => !i.complete || i.naturalWidth === 0).length, imgs: document.images.length};
}"""


async def sem_scripts(p, motor, largura, celular):
    r = Relato(f"sem scripts {motor:8s} {largura:4d}px")
    nav = await getattr(p, motor).launch()
    pg = await (await contexto(nav, motor, largura, celular, java_script_enabled=False)).new_page()
    erros, pedidos = vigiar(pg)
    await pg.goto(UNICO.as_uri(), wait_until="load"); await pg.wait_for_timeout(250)
    i = await pg.evaluate(INFO_SEM_JS)
    r.ok(not i["js"], "o modo 'uma página por vez' ligou mesmo sem scripts")
    r.ok(i["paginas"] == IDS, f"todas as páginas em sequência: {i['paginas']}")
    r.ok(i["posCab"] == "sticky", f"cabeçalho preso ao topo: {i['posCab']}")
    r.ok(i["videos"] >= 3 and i["slides"] >= 2, f"vídeos e destaques presentes sem scripts: {i['videos']} vídeos, {i['slides']} destaques")
    if celular:
        r.ok(not i["navLinks"] and not i["botaoMenu"], f"menu de computador/botão ☰ não deviam aparecer: {i['navLinks']} {i['botaoMenu']}")
        r.ok(i["faixa"] and i["faixaLinks"] == i["totalLinks"] > 0, f"faixa de links do celular: visível={i['faixa']} links={i['faixaLinks']}/{i['totalLinks']}")
        r.ok(i["altCab"] <= 124, f"cabeçalho alto demais no celular: {i['altCab']}px")
    else:
        r.ok(i["navLinks"] and not i["botaoMenu"] and not i["faixa"], f"menu de computador: {i['navLinks']} botão={i['botaoMenu']} faixa={i['faixa']}")
    r.ok(i["soComJs"] == 0 and i["forms"] == 0, f"sobrou à mostra algo que só funciona com scripts: {i['soComJs']} controle(s), {i['forms']} formulário(s)")
    r.ok(i["avisos"] >= 1 and i["linkAviso"].startswith("https://wa.me/"), f"aviso no lugar do formulário: {i['avisos']} {i['linkAviso'][:40]}")
    r.ok(i["quebradas"] == 0 and i["imgs"] > 0, f"imagens: {i['imgs']} ({i['quebradas']} quebradas)")
    r.ok(i["sw"] <= i["cw"] + 1, f"rolagem lateral: {i['sw']} > {i['cw']}")
    seletor = '#mobile-menu a.m-link[href="#{}"]' if celular else '#site-header a.nav-link[href="#{}"]'
    menu = [x for x in await pg.evaluate(PAGINAS_DO_MENU) if x in IDS]
    for dest in (menu[1], menu[-1], menu[0]):
        await pg.click(seletor.format(dest)); await pg.wait_for_timeout(250)
        topo, hsh, e = await pg.evaluate(TOPO_DE, dest), await pg.evaluate("location.hash"), await pg.evaluate(ESTADO)
        # a página pedida para logo abaixo da parte fixa do cabeçalho (ou no topo, se for a primeira)
        r.ok(hsh == "#" + dest and (e["altCab"] <= topo <= e["altCab"] + 40 or (dest == IDS[0] and e["y"] <= 2)), f"link {dest}: endereço={hsh}, página em y={topo}, cabeçalho até {e['altCab']}")
    trecho = await pg.evaluate("""() => { for (const a of document.querySelectorAll('.pagina a[href^="#"]')) { const t = document.getElementById(a.getAttribute('href').slice(1));
        if (t && !t.hasAttribute('data-pagina')) return [a.closest('[data-pagina]').id, t.id]; } return null; }""")
    if trecho:
        await pg.locator(f'#{trecho[0]} a[href="#{trecho[1]}"]').locator("visible=true").first.click(); await pg.wait_for_timeout(250)
        topo, e = await pg.evaluate(TOPO_DE, trecho[1]), await pg.evaluate(ESTADO)
        r.ok(e["altCab"] <= topo <= e["altCab"] + 40, f"link para #{trecho[1]}: parou em y={topo}; a parte fixa do cabeçalho vai até {e['altCab']}px")
    r.ok(not erros and not pedidos, f"erros={erros[:2]} pedidos={pedidos[:2]}")
    await nav.close()
    return r.fim(f"altura total {i['altura']}px")


# ───────────────────────────── 3. Moldura isolada ─────────────────────────────
async def moldura(p, motor, modo, largura, origem):
    r = Relato(f"moldura     {motor:8s} {largura:4d}px ({modo})")
    nav = await getattr(p, motor).launch()
    ctx = await nav.new_context(viewport={"width": largura, "height": 800}, locale="pt-BR")
    pg = await ctx.new_page()
    erros, pedidos = vigiar(pg, proprio=(origem, "data:", "blob:", "about:"))
    abas = []
    ctx.on("page", lambda nova: abas.append(nova.url))
    await pg.goto(f"{origem}/{modo}.html", wait_until="load"); await pg.wait_for_timeout(700)
    if not r.ok(len(pg.frames) > 1, "a moldura não carregou"):
        await nav.close(); return r.fim()
    fr = pg.frames[1]
    await fr.wait_for_selector("#site-header a.brand", timeout=8000)
    endereco = fr.url.split("#")[0]
    e = await fr.evaluate(ESTADO)
    r.ok(e["js"] and e["vis"] == [IDS[0]], f"abertura: js={e['js']} {e['vis']}")
    celular = largura <= 1080
    no_menu = [x for x in await fr.evaluate(PAGINAS_DO_MENU) if x in IDS]

    async def abrir(dest):
        if dest in no_menu:
            if celular:
                await fr.click("#nav-toggle"); await fr.click(f'#mobile-menu a.m-link[href="#{dest}"]')
            else:
                await fr.click(f'#site-header a.nav-link[href="#{dest}"]')
        else:
            await fr.locator(f'#site-footer a[href="#{dest}"]').first.click()
        await pg.wait_for_timeout(200)
        return await fr.evaluate(ESTADO)
    try:
        for dest in (IDS[1], IDS[len(IDS) // 2], IDS[-1], IDS[0]):
            e = await abrir(dest)
            r.ok(e["vis"] == [dest] and e["titulo"] == TITULO[dest] and e["y"] == 0, f"{dest}: {e['vis']} y={e['y']}")
            r.ok(e["ativo"] == ([dest] if dest in no_menu else []), f"{dest}: item ativo {e['ativo']}")
            r.ok(not e["quebradas"] and e["sw"] <= e["cw"] + 1, f"{dest}: imagens {e['quebradas']}, largura {e['sw']}/{e['cw']}")
        r.ok((await fr.evaluate("location.hash")) == "#" + IDS[0], "o endereço de dentro da moldura não acompanha a página")
        # link para outro site: a moldura isolada bloqueia; a prévia tem de continuar no lugar
        externo = fr.locator(f'#{IDS[0]} a[href^="http"]').first
        if await externo.count():
            await externo.click(timeout=4000); await pg.wait_for_timeout(500); e = await fr.evaluate(ESTADO)
            r.ok(e["vis"] == [IDS[0]], f"depois de clicar num link externo a prévia mudou: {e['vis']}")
    except Exception as ex:
        r.ok(False, f"a moldura parou de responder: {str(ex).splitlines()[0][:140]}")
    r.ok(pg.url == f"{origem}/{modo}.html", f"a página de fora mudou de endereço: {pg.url}")
    r.ok(len(pg.frames) == 2 and pg.frames[1].url.split("#")[0] == endereco, f"a moldura foi para outro endereço: {[f.url[:60] for f in pg.frames[1:]]}")
    r.ok(not pedidos, f"pedidos à internet: {sorted(set(pedidos))[:3]}")
    graves = [c for c in erros if not re.search(r"sandbox|allow-popups|blocked|not allowed", c, re.I)]   # os bloqueios da moldura são esperados
    r.ok(not graves, f"erros: {sorted(set(graves))[:3]}")
    await nav.close()
    return r.fim(f"abas novas abertas: {len(abas)}")


# ───────────────────────────── 4. Fidelidade ─────────────────────────────
PRONTO = """async () => { document.querySelectorAll('img[loading="lazy"]').forEach(i => i.loading = 'eager');
  await Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
  await document.fonts.ready; window.scrollTo(0, 0); }"""


async def fidelidade(p, motor, largura, site):
    import numpy as np
    from PIL import Image
    r = Relato(f"fidelidade  {motor:8s} {largura:4d}px")
    nav = await getattr(p, motor).launch()
    ctx = await nav.new_context(viewport={"width": largura, "height": 800}, reduced_motion="reduce", service_workers="block", device_scale_factor=1)
    normal, unico = await ctx.new_page(), await ctx.new_page()
    pior = 0.0
    for pid in IDS:
        await normal.goto(f"{site}/{ARQUIVO_DE[pid]}", wait_until="networkidle")
        await normal.evaluate(PRONTO); await normal.wait_for_timeout(150)
        await unico.goto("about:blank"); await unico.goto(UNICO.as_uri() + ("" if pid == IDS[0] else "#" + pid), wait_until="load")
        await unico.evaluate(PRONTO); await unico.wait_for_timeout(150)
        a = Image.open(io.BytesIO(await normal.screenshot(full_page=True))).convert("RGB")
        c = Image.open(io.BytesIO(await unico.screenshot(full_page=True))).convert("RGB")
        if not r.ok(a.size == c.size, f"{pid}: tamanhos diferentes — site {a.size}, arquivo único {c.size}"):
            continue
        dif = np.abs(np.asarray(a, dtype=np.int16) - np.asarray(c, dtype=np.int16)).max(axis=2)
        pct = float((dif > 24).mean() * 100)
        pior = max(pior, pct)
        if not r.ok(pct <= 0.02, f"{pid}: {pct:.3f}% dos pontos diferentes do site normal"):
            ys, xs = np.where(dif > 24)
            r.falhas[-1] += f" (região x {xs.min()}–{xs.max()}, y {ys.min()}–{ys.max()})"
    await nav.close()
    return r.fim(f"{len(IDS)} páginas · maior diferença: {pior:.4f}% dos pontos")


# ───────────────────────────── Principal ─────────────────────────────
async def principal(motores, partes):
    tudo_ok = True
    pasta = Path(tempfile.mkdtemp(prefix="unico-teste-"))
    base = ('<!doctype html><html><head><meta charset="utf-8"><title>PAINEL</title><style>html,body{margin:0;height:100%%;background:#333}'
            'iframe{display:block;border:0;width:100%%;height:100%%;background:#fff}</style></head><body>%s</body></html>')
    (pasta / "unico.html").write_text(FONTE, encoding="utf-8")
    (pasta / "srcdoc.html").write_text(base % f'<iframe sandbox="allow-scripts" srcdoc="{html.escape(FONTE, quote=True)}"></iframe>', encoding="utf-8")
    (pasta / "src.html").write_text(base % '<iframe sandbox="allow-scripts" src="unico.html"></iframe>', encoding="utf-8")
    (pasta / "blob.html").write_text(base % ('<iframe id="f" sandbox="allow-scripts"></iframe><script>fetch("unico.html").then(r => r.text()).then(t => {'
                                             ' document.getElementById("f").src = URL.createObjectURL(new Blob([t], {type: "text/html"})); });</script>'), encoding="utf-8")
    painel, site = Servidor(pasta), Servidor(RAIZ)
    print(f"Arquivo: {UNICO} ({UNICO.stat().st_size / 1048576:.2f} MB) · {len(IDS)} páginas: {', '.join(IDS)}\n", flush=True)

    async def tentar(coro, nome):
        try:
            return await coro
        except Exception as ex:
            linhas = [l.strip() for l in str(ex).splitlines() if l.strip()]
            print(f"❌ {nome}: o teste não conseguiu rodar — {' | '.join(linhas[:4])[:420]}", flush=True)
            return False
    try:
        async with async_playwright() as p:
            for motor in motores:
                if "navegacao" in partes:
                    for largura, cel in TELAS:
                        tudo_ok &= await tentar(navegacao(p, motor, largura, cel), f"navegação {motor} {largura}")
                if "sem-scripts" in partes:
                    for largura, cel in TELAS:
                        tudo_ok &= await tentar(sem_scripts(p, motor, largura, cel), f"sem scripts {motor} {largura}")
                if "moldura" in partes:
                    for modo, largura in (("srcdoc", 1280), ("srcdoc", 480), ("blob", 1280), ("src", 1280)):
                        tudo_ok &= await tentar(moldura(p, motor, modo, largura, painel.url), f"moldura {motor} {modo}")
                if "fidelidade" in partes:
                    for largura, _ in TELAS:
                        tudo_ok &= await tentar(fidelidade(p, motor, largura, site.url), f"fidelidade {motor} {largura}")
    finally:
        painel.parar(); site.parar()
        shutil.rmtree(pasta, ignore_errors=True)
    print("\nRESULTADO:", "TUDO CERTO ✅" if tudo_ok else "HÁ FALHAS ❌", flush=True)
    return tudo_ok


if __name__ == "__main__":
    opcoes = argparse.ArgumentParser(description="Testa o arquivo único em navegadores de verdade.")
    opcoes.add_argument("--so", choices=MOTORES, action="append", help="testar só este navegador (pode repetir)")
    opcoes.add_argument("--partes", default=",".join(PARTES), help="quais partes rodar, separadas por vírgula: " + ", ".join(PARTES))
    args = opcoes.parse_args()
    escolhidas = [x.strip() for x in args.partes.split(",") if x.strip()]
    desconhecidas = [x for x in escolhidas if x not in PARTES]
    if desconhecidas:
        sys.exit(f"Parte desconhecida: {', '.join(desconhecidas)}. Use: {', '.join(PARTES)}")
    sys.exit(0 if asyncio.run(principal(args.so or MOTORES, escolhidas)) else 1)
