# Gera as fontes do app a partir das fontes variáveis da versão web (@fontsource-variable, licença OFL).
# O React Native não aplica os eixos de uma fonte variável (a web usa font-stretch: 92% na Archivo), então cada peso
# vira um arquivo estático. Junta os subconjuntos latin e latin-ext num arquivo só.
# Uso (na raiz do repositório, com o node_modules instalado): pip install fonttools brotli && python3 apps/mobile/scripts/fontes.py
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger

RAIZ = os.path.join(os.path.dirname(__file__), "..", "..", "..")
SAIDA = os.path.join(os.path.dirname(__file__), "..", "assets", "fontes")
FONTES = [
    # nome no app, pacote, arquivo (sem o subconjunto), eixos fixos de cada peso
    ("Archivo", "archivo", "wdth-normal", {"wdth": 92}, [400, 500, 600, 700, 800]),
    ("BigShoulders", "big-shoulders-display", "wght-normal", {}, [700, 800]),
]

def instancia(caminho, eixos, peso, nome, estilo):
    f = TTFont(caminho)
    f = instantiateVariableFont(f, {**eixos, "wght": peso}, updateFontNames=False)
    # nomes iguais ao do arquivo: é o nome que o app usa em fontFamily
    for rec in f["name"].names:
        if rec.nameID in (1, 16): rec.string = nome
        elif rec.nameID in (2, 17): rec.string = "Regular"
        elif rec.nameID in (4, 6): rec.string = estilo
    f.flavor = None
    return f

os.makedirs(SAIDA, exist_ok=True)
for nome, pacote, arq, eixos, pesos in FONTES:
    base = os.path.join(RAIZ, "node_modules", "@fontsource-variable", pacote, "files")
    for peso in pesos:
        estilo = f"{nome}-{peso}"
        partes = []
        for sub in ("latin", "latin-ext"):
            f = instancia(os.path.join(base, f"{pacote}-{sub}-{arq}.woff2"), eixos, peso, estilo, estilo)
            tmp = os.path.join(SAIDA, f".{sub}.ttf"); f.save(tmp); partes.append(tmp)
        junto = Merger().merge(partes)
        for rec in junto["name"].names:
            if rec.nameID in (1, 16, 4, 6): rec.string = estilo
            elif rec.nameID in (2, 17): rec.string = "Regular"
        junto["OS/2"].usWeightClass = 400  # cada peso é uma família própria ("Archivo-700"): o app não pede negrito sintético
        junto.save(os.path.join(SAIDA, f"{estilo}.ttf"))
        for t in partes: os.remove(t)
        print(estilo)
    lic = os.path.join(RAIZ, "node_modules", "@fontsource-variable", pacote, "LICENSE")
    with open(lic) as a, open(os.path.join(SAIDA, f"{nome}-OFL.txt"), "w") as b: b.write(a.read())
