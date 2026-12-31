"""Extract the four generated artwork sheets; no procedural art is drawn here.
Cuts run through the empty gutters in the actual source PNGs. Runtime sprites
use stable canvas sizes, and goalpost anchors match the 2.5D physics coordinates.
"""
from pathlib import Path
from PIL import Image, ImageOps
ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art/generated'
ASSETS = ROOT / 'assets'
RESAMPLE = Image.Resampling.LANCZOS

def crop_art(im, box):
    cell = im.crop(box).convert('RGBA')
    alpha = cell.getchannel('A')
    # Ignore near-invisible pixels only for calculating trim bounds, preserving real alpha.
    bbox = alpha.point(lambda p: 255 if p >= 5 else 0).getbbox()
    if not bbox:
        raise ValueError(f'Empty art cell {box}')
    return cell.crop(bbox)

def fit(im, size, pad=4):
    w,h=size
    factor=min((w-pad*2)/im.width,(h-pad*2)/im.height)
    im=im.resize((round(im.width*factor),round(im.height*factor)),RESAMPLE)
    out=Image.new('RGBA',size)
    out.paste(im,((w-im.width)//2,(h-im.height)//2))
    return out

def extract(name, ys, rows, folder):
    im=Image.open(SRC/name)
    assert im.mode=='RGBA'
    result=[]
    for r,(xs, specs) in enumerate(rows):
        for i,(key,size) in enumerate(specs):
            cell=crop_art(im,(xs[i],ys[r],xs[i+1],ys[r+1]))
            out=fit(cell,size)
            out.save(ASSETS/folder/(key+'.png'),optimize=True)
            result.append(out)
    return result

def build():
    specs=lambda names,size:[(key,size) for key in names.split()]
    shots=extract('special-shots.png',[0,355,692,1086],[
        ([0,362,724,1088,1448],specs('special_crescent special_fish special_banana special_lightning',(160,160))),
        ([0,373,725,1080,1448],specs('special_meteor special_tornado special_hourglass special_rocket',(160,160))),
        ([0,374,727,1087,1448],specs('special_wolf special_rainbow special_eagle special_sakura',(160,160))),
    ],'balls')
    sheet=Image.new('RGBA',(640,480))
    for i,im in enumerate(shots): sheet.paste(im,(i%4*160,i//4*160))
    sheet.save(ASSETS/'balls/special_balls_sheet.png',optimize=True)
    extract('match-vfx.png',[0,399,789,1218],[
        ([0,422,855,1291],specs('vfx_fire vfx_ice vfx_lightning',(192,192))),
        ([0,424,859,1291],specs('vfx_sakura vfx_meteor vfx_tornado',(192,192))),
        ([0,434,850,1291],[('vfx_impact',(128,128)),('vfx_stars',(128,64)),('vfx_dust',(96,96))]),
    ],'effects')
    extract('ui-icons.png',[0,407,797,1199],[
        ([0,436,880,1312],specs('flag_tr flag_jp icon_trophy',(96,96))),
        ([0,433,845,1312],[('icon_coin',(64,64)),('icon_energy',(96,96)),('icon_special',(96,96))]),
        ([0,440,872,1312],specs('icon_cleat icon_captain icon_weather',(96,96))),
    ],'icons')
    build_goals()

def build_goals():
    im=Image.open(SRC/'goal-net-states.png')
    # x crops use actual clear spaces, not assumed equally spaced cuts.
    # Pole center is determined by the longest nontransparent vertical column.
    upright = None
    for i,(x0,x1,depth,suffix) in enumerate([(0,661,115,''),(661,1264,138,'_hit'),(1264,2172,153,'_super')]):
        cell=crop_art(im,(x0,0,x1,im.height))
        a=cell.getchannel('A')
        counts=[sum(1 for y in range(cell.height) if a.getpixel((x,y))>145) for x in range(cell.width)]
        pole=max(counts)
        columns=[x for x,n in enumerate(counts) if n>=pole*.98 and x>cell.width*.65]
        cx=(min(columns)+max(columns))/2 if columns else float(counts.index(pole))
        # Goal line at world x=160; goalpost tops and feet occupy y=25..400.
        scale_x=depth/max(1,cx)
        w=round(cell.width*scale_x); h=375
        sprite=cell.resize((w,h),RESAMPLE)
        left=round(160-cx*scale_x)
        full=Image.new('RGBA',(220,440))
        full.paste(sprite,(left,25))
        # Match the same rigid post across all three net deformation frames.
        # This is cropped from the generated normal frame, not redrawn.
        if upright is None:
            upright=full.crop((151,0,220,440))
        else:
            full.paste(upright,(151,0))
        full.save(ASSETS/f'goals/goal_{i}.png',optimize=True)
        # Separate the near upright (drawn in front of players) from the net
        # and far pole. Compositing both layers recreates the source exactly.
        back=full.copy(); front=Image.new('RGBA',full.size)
        # Preserve the full lower upright and nearer white frame across states.
        xcut=max(0,round(160-12))
        near=full.crop((xcut,245,220,440))
        front.paste(near,(xcut,245))
        back.paste((0,0,0,0),(xcut,245,220,440))
        for part,layer in [('back',back),('front',front)]:
            layer.save(ASSETS/f'goals/goal_left_{part}{suffix}.png',optimize=True)
            ImageOps.mirror(layer).save(ASSETS/f'goals/goal_right_{part}{suffix}.png',optimize=True)

if __name__=='__main__':
    build()
