#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Monta o .zip de publicação do site — o arquivo que se arrasta na Vercel.

Uso (na pasta do site):
    python3 tools/empacotar-publicacao.py

O que entra: exatamente o que a Vercel publicaria — a lista vem do próprio
conferidor (node tools/conferir-vercel.js --listar), que aplica o .vercelignore.
Assim o zip e o site publicado nunca ficam diferentes.

O que NÃO entra: tools/, .github/, os .md, o 00-LEIA-ME.txt, node_modules e
qualquer cópia de trabalho. Os arquivos ficam na RAIZ do zip (sem pasta por
dentro): ao arrastar o zip, a Vercel já abre em /index.html.

O arquivo sai na pasta do site, com data e hora no nome, e o anterior é apagado.
Não precisa instalar nada: usa só o Python e o Node que o projeto já usa.
"""
import datetime
import subprocess
import sys
import zipfile
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

RAIZ = Path(__file__).resolve().parents[1]
NOME = "jardim-cristao-publicar"

# arquivos de ajuste que não precisam ir dentro do zip
FORA = {".gitignore", ".vercelignore", ".gitattributes"}


def lista_do_conferidor():
    """Pede ao conferidor a lista do que vai para o ar (uma só fonte de verdade)."""
    try:
        saida = subprocess.run(["node", "tools/conferir-vercel.js", "--listar"],
                               cwd=RAIZ, capture_output=True, text=True, check=True).stdout
    except FileNotFoundError:
        sys.exit("❌ Não achei o Node.js. Instale em https://nodejs.org e rode de novo.")
    except subprocess.CalledProcessError as erro:
        sys.exit("❌ O conferidor falhou:\n" + (erro.stdout or "") + (erro.stderr or ""))
    arquivos = [linha.strip() for linha in saida.splitlines() if linha.strip()]
    if not arquivos:
        sys.exit("❌ O conferidor não devolveu nenhum arquivo.")
    return [a for a in arquivos if a not in FORA]


def principal():
    arquivos = lista_do_conferidor()
    falta = [a for a in arquivos if not (RAIZ / a).is_file()]
    if falta:
        sys.exit("❌ Arquivos da lista que não existem: " + ", ".join(falta))

    carimbo = datetime.datetime.now().strftime("%Y-%m-%d")
    destino = RAIZ / f"{NOME}-{carimbo}.zip"
    for antigo in sorted(RAIZ.glob(f"{NOME}-*.zip")):
        if antigo != destino:
            antigo.unlink()

    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for caminho in arquivos:                      # sem pasta por dentro: tudo na raiz
            z.write(RAIZ / caminho, caminho)

    tamanho = destino.stat().st_size / 1e6
    print(f"✅ {destino.name} pronto · {len(arquivos)} arquivos · {tamanho:.1f} MB")
    print("   Vercel → Add New → Project → arraste este .zip (ou solte a pasta).")
    print("   Depois: Settings → Domains → jardimcristao.com.br e www.jardimcristao.com.br.")


if __name__ == "__main__":
    principal()
