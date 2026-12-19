"""Prepare the three Gironde regions. See README.md for the input filenames."""
from pathlib import Path
import base64, io, json, sys, sqlite3, tempfile
import numpy as np
from scipy.spatial import cKDTree
from shapely import wkb
w=Path(sys.argv[1])
root=Path(__file__).resolve().parents[1]
out=root/'assets/regions'
out.mkdir(exist_ok=True)
import csv,collections
rois=collections.defaultdict(list)
with (w/'tiles.csv').open() as f:
 for row in csv.DictReader(line for line in f if 'D033-2018' in line or line.startswith('split,')):
  rois[row['roi']].append(row)

import rasterio,zipfile
def mosaic(z,roi):
 tiles=[]
 for path in z.namelist():
  if '/'+roi+'/' not in path:continue
  with rasterio.MemoryFile(z.read(path)) as mem,mem.open() as ds:
   assert ds.count==120 and ds.crs.to_epsg()==2154
   tiles.append((ds.bounds.left,ds.bounds.top,ds.read().reshape(12,10,10,10)[:,[2,1,0]]))
 west=min(x for x,y,a in tiles)
 north=max(y for x,y,a in tiles)
 frames=np.zeros((12,3,50,50),dtype='float32')
 cells=set()
 for x,y,a in tiles:
  u,v=round((x-west)/10.24),round((north-y)/10.24)
  frames[:,:,v:v+10,u:u+10]=a
  cells.add((u,v))
 assert len(cells)==25 and len(tiles)==25
 return frames,west,north
def rgb(frames):
 return (np.clip((frames-80)/1950,0,1)**.69*255).astype('uint8')

palettes=json.loads((w/'palettes.json').read_text())
colors={'segment':palettes['segment'],'forest':palettes['forest']}
axes=json.loads((w/'labels.json').read_text())['natural_habitat']['columns']
for key,axis in zip(['habitat','moisture','soil','climate'],axes):
 colors[key]=palettes['natural_habitat'][axis]
(root/'_src/palettes.json').write_text(json.dumps(colors,indent=2),encoding='utf8')

def graph(archive, points, west, south, base):
 # 2D reference lines. Drape them over the local DTM for the oblique preview.
 points=points[np.isfinite(points[:,8])]
 terrain=points[:,2]-points[:,8]-base
 nearest=cKDTree(points[:,:2])
 with tempfile.TemporaryDirectory() as tmp:
  gpkg=Path(tmp)/'roads.gpkg'
  gpkg.write_bytes(archive.read(next(n for n in archive.namelist() if n.endswith('.gpkg'))))
  db=sqlite3.connect(gpkg)
  try:
   paths=[]
   for b, in db.execute('select geom from edges order by fid'):
    geom=wkb.loads(b[8+[0,32,48,48,64][(b[3]>>1)&7]:])
    line=np.array(geom.coords)[:,:2]-[west,south]
    line=np.vstack([np.linspace(a,b,max(1,int(np.ceil(np.linalg.norm(b-a)/4))),endpoint=False) for a,b in zip(line,line[1:])]+[line[-1:]])
    z=np.median(terrain[nearest.query(line,k=5)[1]],axis=1)
    paths.append(np.column_stack([line-256,z]).round(2).tolist())
  finally:db.close()
 return paths

def pack(data,low,high):
 # XYZ, RGB, height, intensity, land cover + forest, four ecological axes.
 raw=np.empty((len(data),12),dtype='uint8')
 raw[:,:4]=np.clip(np.round(data[:,:2]*65535/512),0,65535).astype('<u2').view('uint8')
 raw[:,4]=np.round((data[:,2]-low)*255/(high-low))
 raw[:,5:8]=data[:,3:6]
 raw[:,8]=np.where(np.isfinite(data[:,8]),np.rint(np.clip(data[:,8],0,25.4)*10),255)
 raw[:,9]=np.rint(np.clip(data[:,9],0,1)*255)
 raw[:,10]=data[:,6]+16*data[:,7]
 # 5 x 4 x 3 x 4 possible habitat codes, including void.
 raw[:,11]=data[:,10]+5*(data[:,11]+4*(data[:,12]+3*data[:,13]))
 assert np.all(raw[:,10]%16==data[:,6]) and np.all(raw[:,10]//16==data[:,7])
 for i,(factor,n) in enumerate([(1,5),(5,4),(20,3),(60,4)]):
  assert np.all(raw[:,11]//factor%n==data[:,10+i])
 return base64.b64encode(raw.tobytes()).decode('ascii')

regions=[]
for roi in ["UU-S2-U2","UF-S2-U6","AF-S2-N9"]:
 rows=rois[roi]
 with zipfile.ZipFile(w/'s2.zip') as archive:
  frames,west,north=mosaic(archive,roi)
 with rasterio.open(out/(roi+'.png'),'w',driver='PNG',dtype='uint8',count=3,height=50,width=600) as ds:
  ds.write(rgb(frames).transpose(1,2,0,3).reshape(3,50,600))
 rng=np.random.default_rng(42)
 sampled=[[],[]]
 cells=set()
 with zipfile.ZipFile(w/(roi+'.zip')) as archive:
  for row in rows:
   def values(key):
    return np.load(io.BytesIO(archive.read(row['tile_id']+'/'+key+'.npy')),allow_pickle=False)
   pts=values('coord').astype('float64')+values('coord_translation')
   assert len(pts)==int(row['n_points'])
   idx=rng.choice(len(pts),15000,replace=False)
   pts=pts[idx]
   x=np.floor(pts[:,0]-float(row['forest_origin_x'])).astype(int)
   y=np.floor(pts[:,1]-float(row['forest_origin_y'])).astype(int)
   mask=values('forest_2d')[0]
   valid=(x>=0)&(y>=0)&(x<mask.shape[1])&(y<mask.shape[0])
   forest=np.full(len(idx),2,dtype='uint8')
   forest[valid]=mask[y[valid],x[valid]]
   pts[:,:2]-=[west,north-512]
   assert pts[:,:2].max()<512.01 and pts[:,:2].min()>-.01
   cells.add(tuple(np.rint(pts[:,:2].min(0)/102.4).astype(int)))
   data=np.column_stack([pts,values('color')[idx],values('segment')[idx],forest,values('elevation')[idx],values('strength')[idx],values('natural_habitat')[idx]])
   assert np.isfinite(np.delete(data,8,axis=1)).all()
   sampled[0].append(data[:6000])
   sampled[1].append(data[6000:])
  assert len(cells)==len(rows)==25
  coarse,fine=map(np.concatenate,sampled)
  low=min(a[:,2].min() for a in [coarse,fine])
  high=max(a[:,2].max() for a in [coarse,fine])
  roads=graph(archive,coarse,west,north-512,low)
 print(roi,len(roads),'edges',low,high)
 for is_detail,data in enumerate([coarse,fine]):
  payload=pack(data,low,high)
  suffix='-detail' if is_detail else ''
  lines=json.dumps([] if is_detail else roads,separators=(',',':'))
  (out/(roi+suffix+'.js')).write_text(f'flairCloud("{roi}",{is_detail},{high-low:.3f},"{payload}",{lines});\n')
 regions.append(dict(id=roi,archive=rows[0]['zip_path'],date=rows[0]['date_lidarhd'],count=sum(int(r['n_points']) for r in rows)))
(root/'_src/regions.json').write_text(json.dumps(regions,indent=2),encoding='utf8')
