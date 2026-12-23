"""Download the public-domain Poly Haven materials the city uses. Usage: fetch.py DIR"""
import json,urllib.request,os,sys
from concurrent.futures import ThreadPoolExecutor as T
root=sys.argv[1]; UA={'User-Agent':'asset-fetch/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=120).read()
jobs=[]
for t in ['medieval_blocks_02','medieval_wall_01','roof_slates_02','clay_roof_tiles_02','grey_roof_tiles_02','aerial_grass_rock','rock_face_03','cobblestone_floor_001','medieval_wood']:
    f=json.loads(get(f'https://api.polyhaven.com/files/{t}'))
    for m in ('Diffuse','nor_gl','Rough','Displacement'):
        if m in f and '2k' in f[m] and 'jpg' in f[m]['2k']: jobs.append((f'{t}/{m}.jpg',f[m]['2k']['jpg']['url']))
for h in ['qwantani_dusk_2_puresky']:
    f=json.loads(get(f'https://api.polyhaven.com/files/{h}')); jobs.append((f'{h}.hdr',f['hdri']['2k']['hdr']['url']))
for m in ['fir_tree_01']:
    g=json.loads(get(f'https://api.polyhaven.com/files/{m}')); b=g['blend']['1k']['blend']
    print(m,b['size']//1000000,'MB')
    jobs.append((f'{m}/{m}.blend',b['url'])); jobs+= [(f'{m}/{p}',x['url']) for p,x in b.get('include',{}).items()]
def dl(j):
    p=os.path.join(root,j[0]); os.makedirs(os.path.dirname(p),exist_ok=True)
    if not os.path.exists(p): open(p,'wb').write(get(j[1]))
list(T(8).map(dl,jobs)); print(len(jobs),'files')
