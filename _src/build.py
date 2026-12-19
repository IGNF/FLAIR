"""Rebuild all public HTML pages in place with Python and Jinja2."""
from pathlib import Path
import re
import hashlib
import struct
import json
from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT = Path(__file__).resolve().parents[1]
env = Environment(loader=FileSystemLoader(ROOT / "_src"), autoescape=True,
                  undefined=StrictUndefined, trim_blocks=True, lstrip_blocks=True)

# Reserve each figure's space before lazy loading so deep links land on the right section.
def png_size(file):
    with (ROOT / 'img' / file).open('rb') as stream:
        stream.seek(16)
        return struct.unpack('>II', stream.read(8))

env.globals['png_size'] = png_size
# Refresh the shared model styles on both homepages and both explorer pages.
env.globals['models_version'] = hashlib.sha256((ROOT / 'assets/models.css').read_bytes()).hexdigest()[:12]
env.globals['palettes'] = json.loads((ROOT/'_src/palettes.json').read_text('utf8'))
env.globals['regions'] = json.loads((ROOT/'_src/regions.json').read_text('utf8'))

def external_links(html):
    # Apply once during generation, including download links in both languages.
    def add_target(match):
        tag = match.group()
        if 'target=' not in tag:
            return tag[:-1] + ' target="_blank" rel="noopener noreferrer">'
        return tag
    return re.sub(r'<a [^>]*href="https?://[^>]*>', add_target, html)

env.globals['samples'] = json.loads((ROOT/'_src/samples.json').read_text('utf8'))

HF = "https://huggingface.co/collections/IGNF/"
datasets = [
    dict(name="FLAIR-HUB", path="FLAIR-HUB/flairhub", year=2026, area=2528, patches=241100,
         domains=74, model="UPerFuse", paper="https://doi.org/10.1016/j.isprsjprs.2026.04.017",
         journal="ISPRS JPRS", code="FLAIR-HUB", arxiv="2506.07080", toy=760,
         title="FLAIR-HUB: Large-scale multimodal dataset for land cover and crop mapping",
         authors="A. Garioud, S. Giordano, N. David, N. Gonthier"),
    dict(name="FLAIR #2", path="FLAIR2/flair_2", year=2023, area=817, patches=77762,
         domains=50, model="U-T&T", paper="https://proceedings.neurips.cc/paper_files/paper/2023/hash/353ca88f722cdd0c481b999428ae113a-Abstract-Datasets_and_Benchmarks.html",
         journal="NeurIPS", code="FLAIR-2", arxiv="2310.13336", toy=1708, contest=13447,
         title="FLAIR: A Country-Scale Land Cover Semantic Segmentation Dataset From Multi-Source Optical Imagery",
         authors="A. Garioud, N. Gonthier, L. Landrieu, A. De Wit, M. Valette, M. Poupée, S. Giordano, B. Wattrelos"),
    dict(name="FLAIR #1", path="FLAIR1/flair_1", year=2022, area=812, patches=77412,
         domains=50, model="U-Net", paper="https://arxiv.org/abs/2211.12979",
         journal="arXiv", code="FLAIR-1", arxiv="2211.12979", toy=226, contest=8769,
         title="FLAIR #1: Semantic segmentation and domain adaptation dataset",
         authors="A. Garioud, S. Peillet, E. Bookjans, S. Giordano, B. Wattrelos")
]
references = json.loads((ROOT / '_src/references.json').read_text(encoding='utf-8'))
for d in datasets:
    d.update(references[d['code']])
    d['hf'] = 'https://huggingface.co/datasets/IGNF/' + ('FLAIR-HUB' if d['year']==2026 else 'FLAIR-1-2')

for fr in (True, False):
    def tr(french, english):
        return french if fr else english

    def url(stem, french=fr):
        return stem + ('_fr' if french else '') + '.html'

    def num(value):
        return f'{value:,}'.replace(',', tr(' ', ','))

    env.globals.update(t=tr, num=num, url=url, fr=fr, lang=tr('fr','en'), datasets=datasets,
                       hf=HF, hub=datasets[0], two=datasets[1], one=datasets[2])
    env.globals.update(classes=list(zip(
        # QGIS CoSIA palette mapped to FLAIR #1 IDs 1–19 by class name.
        # https://github.com/IGNF/FLAIR-HUB/blob/main/color-styles/flair-hub-qgis-style-cosia-num.qml
        "ce7079 987752 a6aab7 bbb096 3375a1 126421 4c9129 b5c335 b08290 8cd76a decf55 d0a349 62d0ff e9effe e48e4d 222222 222222 b9e2d4 222222".split(),
        tr("Bâtiment|Surface perméable|Surface imperméable|Sol nu|Eau|Conifères|Feuillus|Broussailles|Vigne|Surface herbacée|Culture|Terre labourée|Piscine|Neige|Coupe|Mixte|Ligneux|Serre|Indéterminé",
           "Building|Pervious surface|Impervious surface|Bare soil|Water|Conifers|Deciduous trees|Brushwood|Vineyard|Herbaceous vegetation|Crops|Ploughed land|Pool|Snow|Clear cut|Mixed|Woody plants|Greenhouse|Undefined").split('|'))))
    routes = [(None, 'index', 'home'), *((d, d['path'], 'dataset') for d in datasets),
              (datasets[0], 'FLAIR-HUB/extensions', 'extensions'),
              (datasets[0], 'FLAIR-HUB/models', 'model_explorer')]
    for page, stem, kind in routes:
        base = '../' if page else './'
        template = env.get_template(kind + '.html')
        html = template.render(page=page, kind=kind, base=base, home=base+url('index'),
                               alternate=base+url(stem, not fr))
        (ROOT / url(stem)).write_bytes(external_links(html).encode('utf-8'))
        print(url(stem))
