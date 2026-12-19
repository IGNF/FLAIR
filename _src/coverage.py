"""Convert simplified departmental boundaries to the Lambert-93 basemap."""
import json
from pathlib import Path
import sys
import pyproj
from shapely.geometry import shape
from shapely.ops import transform

folder=Path(sys.argv[1])
project=pyproj.Transformer.from_crs(4326,2154,always_xy=True).transform
paths=[]
for feat in json.loads((folder/'dep.json').read_text('utf8'))['features']:
    geom=transform(project,shape(feat['geometry'])).simplify(1150)
    parts=getattr(geom,'geoms',[geom])
    paths.append(''.join('M'+' '.join(f'{round(x)},{-round(y)}' for x,y in g.exterior.coords)+'Z' for g in parts if g.area>1e6))
out=Path(__file__).resolve().parents[1]/'assets/coverage.js'
out.write_text('const francePaths='+json.dumps(paths)+';\n',encoding='utf8')