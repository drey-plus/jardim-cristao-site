#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Gera um arquivo .zip com o projeto do site — para guardar, enviar ou continuar em outro lugar.

Uso (na pasta do site):
    python3 tools/exportar-zip.py              zip leve: o site, os guias e as ferramentas
    python3 tools/exportar-zip.py --completo   inclui também uploads/ (arquivos originais)
                                               e apresentacao/ (PDF de prévia)

O zip sai na pasta exportar/, com data e hora no nome. O zip anterior do mesmo tipo é apagado.
Não precisa instalar nada: usa só o Python.
"""
import argparse
import datetime
import hashlib
import os
import sys
import zipfile
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")      # acentos também no terminal do Windows
except Exception:
    pass

RAIZ = Path(__file__).resolve().parents[1]        # pasta do site (a que contém a pasta tools)
SAIDA = RAIZ / "exportar"
NOME = "jardim-cristao-site"
LEIA_ME = "00-LEIA-ME.txt"

# ✏️ Regras do que entra no zip
NUNCA = {"exportar", "node_modules", "__pycache__", "Thumbs.db", "desktop.ini"}   # nomes que nunca entram
NUNCA_SUFIXOS = {".zip", ".pyc", ".tmp"}
OCULTOS_PERMITIDOS = {".htaccess", ".well-known", ".nojekyll", ".vercelignore"}   # qualquer outro arquivo/pasta oculto fica de fora
SO_NO_COMPLETO = {"uploads", "apresentacao"}                     # pesados e não fazem parte do site
JA_COMPRIMIDOS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".pdf", ".woff", ".woff2", ".mp3", ".mp4"}


def fica_de_fora(nome):
    return nome in NUNCA or (nome.startswith(".") and nome not in OCULTOS_PERMITIDOS)


def listar(completo):
    """Devolve [(arquivo de origem, caminho dentro do projeto)], com o LEIA-ME em primeiro lugar."""
    achados = []
    for pasta, subpastas, arquivos in os.walk(RAIZ):
        na_raiz = Path(pasta) == RAIZ
        subpastas[:] = sorted(d for d in subpastas
                              if not fica_de_fora(d)
                              and not (na_raiz and d in SO_NO_COMPLETO and not completo)
                              and not (Path(pasta) / d).is_symlink())
        for nome in arquivos:
            origem = Path(pasta) / nome
            if fica_de_fora(nome) or origem.suffix.lower() in NUNCA_SUFIXOS:
                continue
            if origem.is_symlink() or not origem.is_file():
                continue
            achados.append((origem, origem.relative_to(RAIZ).as_posix()))
    achados.sort(key=lambda par: (par[1] != LEIA_ME, par[1].casefold()))
    return achados


def agora():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("America/Sao_Paulo"))
    except Exception:                       # computador sem a tabela de fusos: usa o relógio local
        return datetime.datetime.now()


def gerar(completo):
    if not (RAIZ / "index.html").exists():
        sys.exit(f"Não achei index.html em {RAIZ}. Este programa precisa ficar na pasta tools/ do site.")
    arquivos = listar(completo)
    quando = agora()
    pasta_zip = f"{NOME}-{quando:%Y-%m-%d-%Hh%M}" + ("-completo" if completo else "")
    data_zip = (quando.year, quando.month, quando.day, quando.hour, quando.minute, quando.second)

    SAIDA.mkdir(exist_ok=True)
    for antigo in SAIDA.glob(f"{NOME}-*.zip"):          # apaga o zip anterior do mesmo tipo
        if antigo.name.endswith("-completo.zip") == completo:
            antigo.unlink()
    destino = SAIDA / f"{pasta_zip}.zip"

    pastas_feitas = set()
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:

        def criar_pasta(caminho):
            """Registra a pasta (e as de cima) no zip, uma vez só."""
            partes = caminho.split("/")
            for i in range(1, len(partes) + 1):
                nome = "/".join(partes[:i]) + "/"
                if nome in pastas_feitas:
                    continue
                pastas_feitas.add(nome)
                info = zipfile.ZipInfo(nome, date_time=data_zip)
                info.create_system = 3
                info.external_attr = (0o40755 << 16) | 0x10
                info.compress_type = zipfile.ZIP_STORED
                z.writestr(info, b"")

        for origem, rel in arquivos:
            dentro = f"{pasta_zip}/{rel}"
            criar_pasta(dentro.rsplit("/", 1)[0])
            info = zipfile.ZipInfo(dentro, date_time=data_zip)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            info.compress_type = zipfile.ZIP_STORED if origem.suffix.lower() in JA_COMPRIMIDOS else zipfile.ZIP_DEFLATED
            z.writestr(info, origem.read_bytes(), compresslevel=9)

    # conferência: abre o zip pronto e compara cada arquivo com o original
    with zipfile.ZipFile(destino) as z:
        defeito = z.testzip()
        if defeito:
            sys.exit(f"❌ O zip saiu com defeito em: {defeito}")
        for origem, rel in arquivos:
            if hashlib.sha256(z.read(f"{pasta_zip}/{rel}")).digest() != hashlib.sha256(origem.read_bytes()).digest():
                sys.exit(f"❌ O arquivo {rel} ficou diferente do original dentro do zip.")

    por_item = {}
    for origem, rel in arquivos:
        item = rel.split("/")[0] + ("/" if "/" in rel else "")
        por_item[item] = por_item.get(item, 0) + origem.stat().st_size
    print(f"✅ Zip pronto: {destino}")
    print(f"   {len(arquivos)} arquivos · {destino.stat().st_size / 1048576:.1f} MB · conferido arquivo por arquivo")
    print("   pastas incluídas: " + ", ".join(f"{k} ({v / 1048576:.1f} MB)" for k, v in sorted(por_item.items()) if k.endswith("/")))
    if LEIA_ME not in {rel for _, rel in arquivos}:
        print(f"   ⚠ {LEIA_ME} não foi encontrado na pasta do site.")
    if not completo:
        print("   (uploads/ e apresentacao/ ficaram de fora; use --completo para incluir)")
    return destino


if __name__ == "__main__":
    opcoes = argparse.ArgumentParser(description="Gera o zip do projeto do site.")
    opcoes.add_argument("--completo", action="store_true", help="inclui também uploads/ e apresentacao/")
    gerar(opcoes.parse_args().completo)
