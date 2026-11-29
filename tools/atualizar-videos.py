#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Grava a CÓPIA dos vídeos que fica guardada no site: a lista ( assets/videos-data.js )
e as capas ( assets/videos/ ).

Para que serve a cópia
  • É o que o site mostra assim que abre.
  • É o que vale quando a atualização automática não existe: no arquivo único, no PDF
    de prévia, em hospedagens que não sejam a Vercel, ou se o YouTube estiver fora do ar.
  • As capas gravadas aqui são leves e já vêm no tamanho certo.

No site publicado na Vercel os vídeos novos aparecem sozinhos ( api/videos.js ): não é
preciso rodar este programa a cada vídeo. Rode sempre que for publicar o site de novo.
Assim a cópia fica em dia e todos os cartões voltam a mostrar a duração do vídeo
(o vídeo que entra sozinho aparece sem a duração até a publicação seguinte).

O que faz:
  1. pede a lista ao mesmo programa que roda no site publicado ( api/videos.js );
  2. lê a duração de cada vídeo na página do canal no YouTube;
  3. baixa a capa de cada um para  assets/videos/ ;
  4. grava  assets/videos-data.js .

Como usar (na pasta do site, com internet):
    pip install pillow            (uma vez só; é preciso ter também o Node.js instalado)
    python3 tools/atualizar-videos.py

Se o YouTube não responder, nada é alterado: o site continua com os vídeos que já tinha.

Depois de rodar, gere de novo o arquivo único e o zip (veja COMO-EDITAR.md).

✏️  O QUE DÁ PARA AJUSTAR
    Os canais, a quantidade de vídeos de cada um e as palavras que continuam com inicial
    maiúscula nos títulos ficam em  api/videos.js  (CANAIS e NOMES_PROPRIOS) — o mesmo
    lugar de onde o site publicado tira a lista. Assim a cópia e o site nunca divergem.
"""
import datetime
import io
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

try:
    from PIL import Image
except ImportError:
    sys.exit("Falta a biblioteca Pillow. Rode uma vez:  pip install pillow")

RAIZ = Path(__file__).resolve().parents[1]
PASTA_CAPAS = RAIZ / "assets" / "videos"
SAIDA = RAIZ / "assets" / "videos-data.js"
LISTA = RAIZ / "api" / "videos.js"

NAVEGADOR = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
             "Accept-Language": "pt-BR,pt;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+1"}


def baixar(url, tentativas=3):
    ultimo = None
    for i in range(tentativas):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=NAVEGADOR), timeout=40).read()
        except Exception as erro:          # rede instável: tenta de novo
            ultimo = erro
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"não consegui abrir {url} ({ultimo})")


# ───────────────────────── A lista (vem de api/videos.js) ─────────────────────────
def lista_do_youtube():
    """Roda  node api/videos.js : devolve os vídeos de agora, com os títulos já arrumados e a data de cada um."""
    node = shutil.which("node")
    if not node:
        sys.exit("❌ Falta o Node.js (https://nodejs.org): é ele que lê a lista dos canais. Nada foi alterado.")
    if not LISTA.exists():
        sys.exit(f"❌ Não achei {LISTA.relative_to(RAIZ)}, o programa que lê a lista dos canais. Nada foi alterado.")
    try:
        r = subprocess.run([node, str(LISTA)], capture_output=True, text=True, encoding="utf-8", timeout=240)
    except subprocess.TimeoutExpired:
        raise RuntimeError("o YouTube demorou demais para responder")
    if r.returncode != 0:
        motivo = "; ".join(linha.lstrip("⚠ ").strip() for linha in r.stderr.splitlines() if linha.strip()) or "o YouTube não respondeu"
        raise RuntimeError(motivo)
    try:
        return json.loads(r.stdout)
    except ValueError:
        raise RuntimeError("a lista veio em um formato inesperado")


# ───────────────────────── A duração (só aparece na página do canal) ─────────────────────────
def dados_da_pagina(url):
    """Abre uma página do YouTube e devolve os dados que vêm dentro dela.
    De vez em quando o YouTube entrega uma página diferente: por isso tenta algumas vezes."""
    for tentativa in range(4):
        html = baixar(url).decode("utf-8", "replace")
        m = re.search(r"var ytInitialData\s*=\s*(\{.*?\});\s*</script>", html, re.S)
        if m:
            try:
                return json.loads(m.group(1))
            except ValueError:
                pass
        time.sleep(3 * (tentativa + 1))
    raise RuntimeError("a página do YouTube veio em um formato inesperado")


def procurar(obj, chave, achados):
    if isinstance(obj, dict):
        if chave in obj:
            achados.append(obj[chave])
        for valor in obj.values():
            procurar(valor, chave, achados)
    elif isinstance(obj, list):
        for valor in obj:
            procurar(valor, chave, achados)
    return achados


def ler_duracoes(endereco_do_canal):
    """Devolve {código do vídeo: "34:57"} com os vídeos longos que aparecem na página do canal."""
    achadas = {}
    for item in procurar(dados_da_pagina(endereco_do_canal + "/videos"), "lockupViewModel", []):
        for selo in procurar(item.get("contentImage", {}), "thumbnailBadgeViewModel", []):
            if item.get("contentId") and re.fullmatch(r"\d{1,2}(:\d{2}){1,2}", selo.get("text", "")):
                achadas[item["contentId"]] = selo["text"]
    return achadas


def copia_atual():
    """A cópia que já está gravada (para não perder a duração de um vídeo se o YouTube falhar agora)."""
    try:
        texto = SAIDA.read_text(encoding="utf-8")
        return json.loads(texto[texto.index("{"):texto.rindex("}") + 1])
    except Exception:
        return {}


# ───────────────────────── As capas ─────────────────────────
def salvar_capa(vid, nomes, tamanho, destino, qualidade=80):
    """Baixa a capa do vídeo, recorta no formato pedido e grava em JPEG."""
    for nome in nomes:
        try:
            im = Image.open(io.BytesIO(baixar(f"https://i.ytimg.com/vi/{vid}/{nome}.jpg", tentativas=1))).convert("RGB")
        except Exception:
            continue
        if im.width < 200:                                  # o YouTube devolve um quadradinho cinza quando não tem
            continue
        larg, alt = tamanho
        escala = max(larg / im.width, alt / im.height)
        im = im.resize((max(larg, round(im.width * escala)), max(alt, round(im.height * escala))), Image.LANCZOS)
        esq, topo = (im.width - larg) // 2, (im.height - alt) // 2
        im.crop((esq, topo, esq + larg, topo + alt)).save(destino, "JPEG", quality=qualidade, optimize=True, progressive=True)
        return True
    return False


# ───────────────────────── Principal ─────────────────────────
def principal():
    lista = lista_do_youtube()
    canais = {chave: bloco for chave, bloco in lista.items() if isinstance(bloco, dict)}
    if not any(bloco.get("videos") or bloco.get("shorts") for bloco in canais.values()):
        sys.exit("❌ Não encontrei nenhum vídeo. Nada foi alterado.")

    PASTA_CAPAS.mkdir(parents=True, exist_ok=True)
    ja_sabia = {v["id"]: v.get("duracao", "") for bloco in copia_atual().values() if isinstance(bloco, dict) for v in bloco.get("videos", [])}
    resultado = {"atualizadoEm": datetime.date.today().isoformat(), "geradoEm": lista.get("geradoEm", "")}
    usadas = set()
    for chave, origem in canais.items():
        print(f"▶ {origem['nome']} ({origem['canal']})")
        # "UULF…" é a lista automática do YouTube só com os vídeos longos do canal, do mais novo para o mais antigo.
        # É ela que o botão “Assistir aqui” abre — por isso o player sempre começa pelo vídeo mais recente.
        bloco = {"nome": origem["nome"], "canal": origem["canal"], "listaDeVideos": origem["listaDeVideos"], "videos": [], "shorts": []}
        duracoes = {}
        if origem.get("videos"):
            try:
                duracoes = ler_duracoes(origem["canal"])
            except RuntimeError as erro:
                print(f"   ⚠ não consegui ler a duração dos vídeos agora ({erro}); fica a que o site já conhecia")
        for v in origem.get("videos") or []:
            item = {"id": v["id"], "titulo": v["titulo"], "tituloOriginal": v["tituloOriginal"],
                    "duracao": duracoes.get(v["id"]) or ja_sabia.get(v["id"], ""), "data": v.get("data", ""),
                    "capa": f"assets/videos/{v['id']}.jpg"}
            if v.get("referencia"):
                item["referencia"] = v["referencia"]
            if not salvar_capa(v["id"], ["hq720", "maxresdefault", "sddefault", "hqdefault"], (480, 270), RAIZ / item["capa"]):
                print(f"   ⚠ sem capa para {v['id']}; vídeo deixado de fora"); continue
            usadas.add(f"{v['id']}.jpg")
            item["capaPequena"] = f"assets/videos/{v['id']}-p.jpg"      # para as listas, onde a capa aparece pequena
            salvar_capa(v["id"], ["hq720", "maxresdefault", "sddefault", "hqdefault"], (224, 126), RAIZ / item["capaPequena"], 76)
            usadas.add(f"{v['id']}-p.jpg")
            if not bloco["videos"]:                         # o mais recente também ganha uma capa grande (destaque)
                item["capaGrande"] = f"assets/videos/{v['id']}-g.jpg"
                salvar_capa(v["id"], ["maxresdefault", "hq720", "sddefault"], (960, 540), RAIZ / item["capaGrande"], 82)
                usadas.add(f"{v['id']}-g.jpg")
            bloco["videos"].append(item)
            print(f"   vídeo  {item['data'] or '   ?      '} {item['duracao']:>8}  {item['titulo']}")
            time.sleep(0.3)
        for v in origem.get("shorts") or []:
            item = {"id": v["id"], "titulo": v["titulo"], "tituloOriginal": v["tituloOriginal"], "capa": f"assets/videos/{v['id']}.jpg"}
            if v.get("referencia"):
                item["referencia"] = v["referencia"]
            if not salvar_capa(v["id"], ["oar2", "frame0", "hqdefault"], (270, 480), RAIZ / item["capa"], 78):
                print(f"   ⚠ sem capa para {v['id']}; vídeo deixado de fora"); continue
            usadas.add(f"{v['id']}.jpg")
            if not bloco["shorts"]:                         # o mais recente também ganha uma capa grande (cartão da página inicial)
                item["capaGrande"] = f"assets/videos/{v['id']}-g.jpg"
                salvar_capa(v["id"], ["oar2", "frame0", "hqdefault"], (540, 960), RAIZ / item["capaGrande"], 80)
                usadas.add(f"{v['id']}-g.jpg")
            bloco["shorts"].append(item)
            print(f"   curto                       {item['titulo']}" + (f"  ({item['referencia']})" if item.get("referencia") else ""))
        resultado[chave] = bloco

    if not any(resultado[c]["videos"] or resultado[c]["shorts"] for c in canais):
        sys.exit("❌ Não consegui baixar nenhuma capa. Nada foi alterado.")

    hoje = datetime.date.today().strftime("%d/%m/%Y")
    SAIDA.write_text(
        "/* =========================================================\n"
        f"   VÍDEOS DO SITE — cópia gravada em {hoje} por tools/atualizar-videos.py\n"
        "   É o que o site mostra assim que abre. No site publicado na Vercel, os vídeos\n"
        "   novos entram sozinhos por cima desta cópia (api/videos.js).\n"
        "   Para refazer a cópia (lista + capas), rode aquele programa de novo.\n"
        "   (Não adianta corrigir um título aqui à mão: ele volta a ser o do YouTube.)\n"
        "   ========================================================= */\n"
        "window.SITE_VIDEOS = " + json.dumps(resultado, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    for velho in PASTA_CAPAS.glob("*.jpg"):                 # capas de vídeos que saíram da lista
        if velho.name not in usadas:
            velho.unlink()
    total = sum(f.stat().st_size for f in PASTA_CAPAS.glob("*.jpg"))
    print(f"\n✅ {SAIDA.relative_to(RAIZ)} atualizado · {len(usadas)} capas em assets/videos/ ({total / 1024:.0f} KB)")


if __name__ == "__main__":
    try:
        principal()
    except RuntimeError as erro:
        sys.exit(f"❌ {erro}. Nada foi alterado — tente de novo mais tarde.")
