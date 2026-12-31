from pathlib import Path
from PIL import Image, ImageChops, ImageOps
import hashlib
ROOT=Path(__file__).resolve().parents[1]
a=ROOT/'assets'
keys='crescent fish banana lightning meteor tornado hourglass rocket wolf rainbow eagle sakura'.split()
effects='fire ice lightning sakura meteor tornado impact stars dust'.split()
icons='flag_tr flag_jp icon_trophy icon_coin icon_energy icon_special icon_cleat icon_captain icon_weather'.split()
files=[a/'balls'/f'special_{k}.png' for k in keys]+[a/'effects'/f'vfx_{k}.png' for k in effects]+[a/'icons'/f'{k}.png' for k in icons]
hashes=set()
for p in files:
 im=Image.open(p)
 assert im.mode=='RGBA',p
 assert im.getchannel('A').getextrema()[0]==0,p
 assert im.getchannel('A').getbbox(),p
 assert all(im.getpixel((x,y))[3]==0 for x,y in [(0,0),(im.width-1,0),(0,im.height-1),(im.width-1,im.height-1)]),p
 hashes.add(hashlib.sha256(p.read_bytes()).hexdigest())
assert len(hashes)==30
normal=None; widths=[]
for i,suffix in enumerate(['','_hit','_super']):
 direct=Image.open(a/'goals'/f'goal_{i}.png')
 back=Image.open(a/'goals'/f'goal_left_back{suffix}.png')
 front=Image.open(a/'goals'/f'goal_left_front{suffix}.png')
 assert back.size==front.size==direct.size==(220,440)
 for part,im in [('back',back),('front',front)]:
  right=Image.open(a/'goals'/f'goal_right_{part}{suffix}.png')
  assert ImageChops.difference(ImageOps.mirror(im),right).getbbox(alpha_only=False) is None
 merged=Image.alpha_composite(back,front)
 bg=Image.new('RGBA',direct.size,(32,100,48,255))
 assert ImageChops.difference(Image.alpha_composite(bg,merged),Image.alpha_composite(bg,direct)).getbbox(alpha_only=False) is None
 pole=direct.crop((151,0,220,440))
 if normal is None:normal=pole
 else:assert ImageChops.difference(normal,pole).getbbox(alpha_only=False) is None
 widths.append(direct.getchannel('A').getbbox()[0])
assert widths[0]>widths[1]>widths[2],widths
print('30 transparent unique sprites; 3 goal frames, exact post registration and left/right occlusion; all pass.')
