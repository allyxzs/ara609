#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 609.

Cena: carta hidrográfica — três afluentes (Diário do Vale, Boletim da
Bacia, Observatório do Rio) deságuam no rio único com 9 boias, usando
os valores reais da demo offline. O GIF anima uma boia descendo o rio
e os traços de correnteza. Requer Pillow (só para gerar assets; o
agente em si é TypeScript com zero dependências).
"""

import math
import os

from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LARGURA, ALTURA = 820, 460

PAPEL = (243, 236, 217)
GRADE = (216, 205, 176)
TINTA = (23, 58, 77)
CINZA = (90, 113, 130)
RIO = (20, 69, 94)
CORRENTEZA = (127, 196, 216)
BOIA = (233, 196, 106)
AFLUENTES = [
    ("Diário do Vale", "4 itens", (29, 111, 142), 122, 13),
    ("Boletim da Bacia", "3 itens", (42, 157, 143), 198, 10),
    ("Observatório do Rio", "2 itens", (69, 123, 157), 274, 8),
]
FOZ = (520, 238)
BOIAS = 9


def fonte(tamanho, negrito=False):
    candidatos = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if negrito
        else "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if negrito
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for caminho in candidatos:
        if os.path.exists(caminho):
            return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


def bezier(p0, p1, p2, p3, passos=60):
    pontos = []
    for i in range(passos + 1):
        t = i / passos
        u = 1 - t
        x = u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]
        pontos.append((x, y))
    return pontos


def caminho_rio():
    return bezier(FOZ, (575, 285), (645, 345), (735, 438))


def desenhar(quadro=0, total_quadros=12):
    img = Image.new("RGB", (LARGURA, ALTURA), PAPEL)
    d = ImageDraw.Draw(img)
    for x in range(0, LARGURA, 54):
        d.line([(x, 0), (x, ALTURA)], fill=GRADE)
    for y in range(0, ALTURA, 54):
        d.line([(0, y), (LARGURA, y)], fill=GRADE)
    # curvas de nível
    for raio in (90, 140, 195):
        d.ellipse([120 - raio, 60 - raio // 2, 120 + raio, 60 + raio // 2],
                  outline=(180, 190, 160))
        d.ellipse([760 - raio, 90 - raio // 2, 760 + raio, 90 + raio // 2],
                  outline=(180, 190, 160))

    d.text((40, 30), "Bacia do ARA 609 — afluentes virando um rio",
           font=fonte(25, True), fill=TINTA)
    d.text((40, 62), "10 itens brutos · 1 duplicata removida · rio único com 9 itens",
           font=fonte(14), fill=CINZA)

    for nome, vazao, cor, y, espessura in AFLUENTES:
        pontos = bezier((64, y), (210, y - 30), (330, y + 34), FOZ)
        d.line(pontos, fill=cor, width=espessura, joint="curve")
        d.ellipse([56, y - 8, 72, y + 8], fill=cor)
        d.text((64, y - 34), nome, font=fonte(17, True), fill=TINTA)
        d.text((64, y + 12), vazao + " no rio único", font=fonte(12), fill=CINZA)

    rio = caminho_rio()
    d.line(rio, fill=RIO, width=20, joint="curve")
    # correnteza tracejada deslizando com o quadro
    desloc = (quadro * 6) % 26
    for i in range(0, len(rio) - 4, 6):
        if (i + desloc) % 26 < 13:
            d.line([rio[i], rio[i + 4]], fill=CORRENTEZA, width=5)
    d.text((548, 218), "rio único", font=fonte(18, True), fill=RIO)

    # boias fixas dos 9 itens + uma boia viajante animada
    for i in range(BOIAS):
        idx = int((i + 0.6) / BOIAS * (len(rio) - 1))
        x, y = rio[idx]
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=BOIA, outline=TINTA, width=2)
    t = quadro / max(total_quadros - 1, 1)
    idx = int(t * (len(rio) - 1))
    x, y = rio[idx]
    pulso = 11 + 3 * math.sin(quadro * 1.4)
    d.ellipse([x - pulso, y - pulso, x + pulso, y + pulso], outline=(214, 90, 60), width=3)
    d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(214, 90, 60), outline=TINTA, width=2)

    # cartouche de legenda
    d.rectangle([36, 372, 470, 436], outline=TINTA, width=3)
    d.rectangle([41, 377, 465, 431], outline=TINTA, width=1)
    d.text((56, 384), "ARA 609 · COLETOR DE FEEDS", font=fonte(12, True), fill=(138, 109, 47))
    d.text((56, 402), "Todos os afluentes, um rio só.", font=fonte(17), fill=TINTA)
    # rosa dos ventos
    cx, cy = 764, 150
    d.ellipse([cx - 30, cy - 30, cx + 30, cy + 30], outline=TINTA, width=2)
    d.polygon([(cx, cy - 30), (cx + 6, cy), (cx, cy + 30), (cx - 6, cy)], fill=TINTA)
    d.polygon([(cx - 30, cy), (cx, cy - 6), (cx + 30, cy), (cx, cy + 6)], fill=(176, 154, 99))
    d.text((cx - 5, cy - 48), "N", font=fonte(15, True), fill=TINTA)
    return img


def main():
    assets = os.path.join(RAIZ, "assets")
    os.makedirs(assets, exist_ok=True)
    desenhar(quadro=5).save(os.path.join(assets, "print.png"))
    quadros = [desenhar(quadro=i) for i in range(12)]
    quadros[0].save(
        os.path.join(assets, "demo.gif"),
        save_all=True,
        append_images=quadros[1:],
        duration=160,
        loop=0,
    )
    print("assets/print.png e assets/demo.gif gerados (820x460, GIF com 12 quadros)")


if __name__ == "__main__":
    main()
