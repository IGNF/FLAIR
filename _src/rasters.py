"""Render aligned scientific GeoTIFF layers from the FLAIR-HUB sample using GDAL."""
from pathlib import Path
import sys
import base64, json, shutil, tempfile
import xml.etree.ElementTree as ET
import numpy as np
import rasterio

source = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[1]/'assets/tiles'
tiles = [('D044','UN-S2-22_4-9'),('D051','AU-S1-12_5-3'),('D069','UU-S1-10_10-7'),('D044','AA-S1-45_2-4'),('D085','FN-S1-6_3-8'),('D006','NV-S1-8_1-5'),('D068','UU-S1-12_4-3')]

def color(key,values):
    qml = ET.parse(source/(key+'.qml'))
    entries = {int(e.get('value')):list(bytes.fromhex(e.get('color')[1:])) for e in qml.iter('paletteEntry')}
    palette = np.array([entries[i] for i in range(len(entries))],dtype=np.uint8)
    print(key,np.unique(values))
    return palette[values].transpose(2,0,1)

def shade(data):
    lo,hi = np.percentile(data,[1,99])
    return np.clip((data.astype(float)-lo)*220/max(hi-lo,1e-8)+12,0,255).astype('uint8')

def write_tiles(folder, dest):
    # Keep the large images and the two HTML fallbacks directly addressable.
    # Bundle small layers as original PNG/WebP bytes for offline and web use.
    dest.mkdir(exist_ok=True, parents=True)
    layers = {}
    for image in sorted(folder.iterdir()):
        if image.suffix not in ('.png', '.webp'):
            continue
        if image.name == '0-cosia.png' or image.name.endswith(('-rgb.webp', '-ir.webp', '-old.png')):
            shutil.copyfile(image, dest / image.name)
        else:
            encoded = base64.b64encode(image.read_bytes()).decode('ascii')
            layers[image.name] = f'data:image/{image.suffix[1:]};base64,{encoded}'
    js = 'const flairTileSources = ' + json.dumps(layers, indent=2) + ';\n'
    (dest / 'layers.js').write_text(js, encoding='utf-8')

with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    for i,(dept,tile) in enumerate(tiles):
        def band(key):
            with rasterio.open(next(source.glob(f'{dept}-*_{key}_{tile}.tif'))) as r:
                assert r.crs.to_epsg()==2154
                if key!='AERIAL_RGBI':assert np.allclose(extent,r.bounds,atol=.01,rtol=0)
                return r.read(),r.bounds
        def read(key):
            return band(key)[0]
        def render(key,data):
            kind='png' if data.shape[0]==1 or key in ('cosia','lpis') else 'webp'
            with rasterio.open(folder/f'{i}-{key}.{kind}','w',driver=kind.upper(),dtype='uint8',
                               count=data.shape[0],height=data.shape[1],width=data.shape[2],**({'quality':92} if kind=='webp' else {})) as out:
                out.write(data)
        aerial,extent = band('AERIAL_RGBI')
        render('rgb',aerial[:3])
        render('ir',aerial[[3,0,1]])
        render('old',shade(read('AERIAL-RLT_PAN')))
        render('spot',shade(read('SPOT_RGBI')[:3]))
        render('cosia',color('cosia',read('AERIAL_LABEL-COSIA')[0]))
        render('lpis',color('lpis',read('ALL_LABEL-LPIS')[0]))
        dsm,dtm=read('DEM_ELEV')
        # Fixed height scale, 0 to 20 metres above local terrain.
        h=np.clip((dsm-dtm)/20,0,1)
        render('height',np.stack([np.interp(h,[0,.15,.45,1],c) for c in [(17,24,100,255),(39,114,200,230),(60,139,145,116)]]).astype('uint8'))
        series=read('SENTINEL2_TS').reshape(-1,10,10,10)
        render('s2',shade(np.median(series[:,[2,1,0]],axis=0)))
        for orbit in ['ASC','DESC']:
            radar=read('SENTINEL1-'+orbit+'_TS')
            render(orbit.lower(),shade(np.median(radar[::2],axis=0,keepdims=True)))
    write_tiles(folder, dest)
