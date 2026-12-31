#!/usr/bin/env python3
"""
Builds:
1. Exact-coordinate 2.5D lush mowed turf pitch (assets/fields/turf_pro.jpg) using grass texture from raw stadium_turf.jpg
   so white goal lines, touchlines, penalty boxes, and center circle align pixel-perfectly with GAME_CONFIG.pitch.
2. Exact-perspective 2.5D split-layer Left & Right Goals (back net + front post/side) aligned to leftLine/rightLine/centerY/goalDepthY/goalHeightZ.
3. 13 Goal-3-style 3D-cartoon transformed special shot projectiles (assets/balls/special_*.png) so NO special shot looks like a normal ball.
"""
import os
import math
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "assets", "raw")
ASSETS = os.path.join(ROOT, "assets")


def build_aligned_turf():
    """Create 2100x380 (1:2 scale of 4200x760 covering y=280..1040) lush mowed grass turf with exact white pitch lines."""
    W, H = 2100, 380  # world x = px*2, world y = 280 + py*2
    def wx(x): return int(round(x / 2.0))
    def wy(y): return int(round((y - 280.0) / 2.0))

    # Extract a clean grass texture patch from raw stadium_turf.jpg for rich organic grain
    raw_turf = Image.open(os.path.join(RAW, "stadium_turf.jpg")).convert("RGB")
    rw, rh = raw_turf.size
    patch = raw_turf.crop((int(rw * 0.36), int(rh * 0.56), int(rw * 0.48), int(rh * 0.86))).resize((260, H), Image.LANCZOS)

    img = Image.new("RGB", (W, H), (34, 132, 48))
    # Tile organic grass texture horizontally
    for x in range(0, W, 260):
        img.paste(patch, (x, 0))

    # Overlay clean vertical mowed grass stripes (alternating sunlit / emerald bands)
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    stripe_w = 105
    for i, x in enumerate(range(0, W, stripe_w)):
        col = (120, 220, 80, 34) if i % 2 == 0 else (12, 72, 24, 38)
        od.rectangle((x, 0, x + stripe_w, H), fill=col)

    # Subtle darker apron outside touchlines/goal lines
    left_x, right_x = wx(360), wx(3840)
    top_y, bot_y = wy(340), wy(980)
    cx, cy = wx(2100), wy(660)
    od.rectangle((0, 0, W, top_y), fill=(10, 46, 18, 70))
    od.rectangle((0, bot_y, W, H), fill=(10, 46, 18, 70))
    od.rectangle((0, top_y, left_x, bot_y), fill=(10, 46, 18, 55))
    od.rectangle((right_x, top_y, W, bot_y), fill=(10, 46, 18, 55))

    img = Image.alpha_composite(img.convert("RGBA"), overlay)
    d = ImageDraw.Draw(img)

    line_col = (248, 252, 246, 238)
    lw = 4

    # Outer pitch rectangle
    d.rectangle((left_x, top_y, right_x, bot_y), outline=line_col, width=lw)
    # Halfway line
    d.line((cx, top_y, cx, bot_y), fill=line_col, width=lw)
    # Center circle (perspective ellipse: wider in X than Y)
    d.ellipse((cx - 110, cy - 68, cx + 110, cy + 68), outline=line_col, width=lw)
    d.ellipse((cx - 6, cy - 4, cx + 6, cy + 4), fill=line_col)

    # Left & Right Penalty boxes (width 460 -> 230px, height 400 -> 200px)
    pb_w, pb_h = wx(460), 100
    d.rectangle((left_x, cy - pb_h, left_x + pb_w, cy + pb_h), outline=line_col, width=lw)
    d.rectangle((right_x - pb_w, cy - pb_h, right_x, cy + pb_h), outline=line_col, width=lw)

    # Left & Right Goal boxes (6-yard box)
    gb_w, gb_h = 88, 62
    d.rectangle((left_x, cy - gb_h, left_x + gb_w, cy + gb_h), outline=line_col, width=lw)
    d.rectangle((right_x - gb_w, cy - gb_h, right_x, cy + gb_h), outline=line_col, width=lw)

    # Penalty spots
    d.ellipse((left_x + 158, cy - 4, left_x + 166, cy + 4), fill=line_col)
    d.ellipse((right_x - 166, cy - 4, right_x - 158, cy + 4), fill=line_col)

    # Penalty arcs
    d.arc((left_x + 120, cy - 52, left_x + 258, cy + 52), -58, 58, fill=line_col, width=lw)
    d.arc((right_x - 258, cy - 52, right_x - 120, cy + 52), 122, 238, fill=line_col, width=lw)

    # Goal mouth shadow strip behind goal lines
    gm_h = 55  # half of 220/2
    d.rectangle((left_x - 58, cy - gm_h, left_x - 2, cy + gm_h), fill=(16, 62, 28, 120))
    d.rectangle((right_x + 2, cy - gm_h, right_x + 58, cy + gm_h), fill=(16, 62, 28, 120))

    img.convert("RGB").save(os.path.join(ASSETS, "fields", "turf_pro.jpg"), quality=92)
    print("Built exact-coordinate assets/fields/turf_pro.jpg")


def build_25d_goals():
    """
    Build exact-perspective 2.5D side-view goals matching:
      goalDepthY = 220 (top post at y = centerY - 110, bottom post at y = centerY + 110)
      goalHeightZ = 155 (posts rise 155px upward)
      netDepthX = 115 (net extends 115px behind goal line)
    Canvas size: 220 x 440 (2x supersampled -> 440 x 880).
    Goal line sits at x = 160 in left-goal sprite (originX = 160/220 = 0.7273),
    centerY sits at y = 290 (originY = 290/440 = 0.6591):
      back-ground post base:  (160, 180)  [y = centerY - 110]
      front-ground post base: (160, 400)  [y = centerY + 110]
      back-top post corner:   (160, 25)   [180 - 155]
      front-top post corner:  (160, 245)  [400 - 155]
      back-net rear ground:   (45, 180)
      front-net rear ground:  (45, 400)
      back-net rear top:      (62, 42)
      front-net rear top:     (62, 262)
    """
    W, H = 220, 440
    S = 2

    def draw_tube(draw, p1, p2, width=10):
        # 3D metallic cylindrical post: dark shadow -> bright white-silver -> specular highlight
        x1, y1 = p1[0] * S, p1[1] * S
        x2, y2 = p2[0] * S, p2[1] * S
        draw.line((x1 + 3, y1 + 3, x2 + 3, y2 + 3), fill=(18, 32, 48, 170), width=width * S + 4)
        draw.line((x1, y1, x2, y2), fill=(175, 192, 210, 255), width=width * S)
        draw.line((x1 - 2, y1 - 2, x2 - 2, y2 - 2), fill=(246, 251, 255, 255), width=max(4, int(width * S * 0.55)))

    def lerp(a, b, t):
        return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)

    def draw_mesh_quad(draw, tl, tr, br, bl, cols=7, rows=9, bulge=0):
        # Semi-transparent net backing
        poly = [(p[0] * S, p[1] * S) for p in (tl, tr, br, bl)]
        draw.polygon(poly, fill=(230, 244, 255, 42))
        net_col = (242, 248, 255, 185)
        for i in range(cols + 1):
            t = i / cols
            p1 = lerp(tl, tr, t)
            p2 = lerp(bl, br, t)
            bx = -bulge * math.sin(t * math.pi)
            draw.line(((p1[0] + bx) * S, p1[1] * S, (p2[0] + bx) * S, p2[1] * S), fill=net_col, width=3)
        for j in range(rows + 1):
            t = j / rows
            p1 = lerp(tl, bl, t)
            p2 = lerp(tr, br, t)
            bx = -bulge * math.sin(t * math.pi)
            draw.line(((p1[0] + bx) * S, p1[1] * S, (p2[0] + bx) * S, p2[1] * S), fill=net_col, width=3)

    # Key 2.5D coordinates for LEFT goal (mouth opens RIGHT)
    bg = (160, 180)   # back post ground
    fg = (160, 400)   # front post ground
    bt = (160, 25)    # back post top
    ft = (160, 245)   # front post top
    rbg = (44, 180)   # rear back ground
    rfg = (44, 400)   # rear front ground
    rbt = (62, 42)    # rear back top
    rft = (62, 262)   # rear front top

    for suffix, bulge in [("", 0), ("_hit", 18)]:
        # BACK LAYER (behind players & ball inside the goal)
        back = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        bd = ImageDraw.Draw(back)
        # Rear net wall (back of goal)
        draw_mesh_quad(bd, rbt, rft, rfg, rbg, cols=6, rows=8, bulge=bulge)
        # Top far side net (y = back)
        draw_mesh_quad(bd, rbt, bt, bg, rbg, cols=6, rows=7, bulge=bulge * 0.4)
        # Roof net
        draw_mesh_quad(bd, rbt, bt, ft, rft, cols=5, rows=8, bulge=bulge * 0.3)
        # Rear metal frame + back upright post
        draw_tube(bd, rbg, bg, width=5)
        draw_tube(bd, rbg, rbt, width=5)
        draw_tube(bd, rbt, bt, width=5)
        draw_tube(bd, rbt, rft, width=5)
        draw_tube(bd, bg, bt, width=10)

        left_back = back.resize((W, H), Image.LANCZOS)
        left_back.save(os.path.join(ASSETS, "goals", f"goal_left_back{suffix}.png"))
        left_back.transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(ASSETS, "goals", f"goal_right_back{suffix}.png"))

        # FRONT LAYER (drawn in front of players & ball inside goal mouth)
        front = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        fd = ImageDraw.Draw(front)
        # Near side net (y = front)
        draw_mesh_quad(fd, rft, ft, fg, rfg, cols=6, rows=7, bulge=bulge * 0.4)
        # Near rear support + front upright post + crossbar
        draw_tube(fd, rfg, fg, width=5)
        draw_tube(fd, rfg, rft, width=5)
        draw_tube(fd, rft, ft, width=5)
        draw_tube(fd, fg, ft, width=10)
        draw_tube(fd, bt, ft, width=10)

        left_front = front.resize((W, H), Image.LANCZOS)
        left_front.save(os.path.join(ASSETS, "goals", f"goal_left_front{suffix}.png"))
        left_front.transpose(Image.FLIP_LEFT_RIGHT).save(os.path.join(ASSETS, "goals", f"goal_right_front{suffix}.png"))

    print("Built exact-perspective 2.5D split-layer Left & Right goals!")


def make_special_ball(name, draw_fn):
    """Render 160x160 2x-supersampled glossy 3D-cartoon transformed special shot projectile."""
    S = 320
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw_fn(img, S)
    out = img.resize((160, 160), Image.LANCZOS)
    out.save(os.path.join(ASSETS, "balls", f"special_{name}.png"))
    return out


def add_glow(img, bbox, color, blur=18):
    g = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse(bbox, fill=color)
    g = g.filter(ImageFilter.GaussianBlur(radius=blur))
    return Image.alpha_composite(g, img)


def build_special_balls():
    print("Rendering 13 Goal-3-style transformed special-shot ball sprites...")
    rendered = []

    # 1. Kızıl Hilal (Blazing Crimson-Gold Crescent Moon)
    def draw_crescent(img, S):
        d = ImageDraw.Draw(img)
        # Fiery aura
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((28, 28, 292, 292), fill=(255, 45, 25, 165))
        aura = aura.filter(ImageFilter.GaussianBlur(20))
        img.alpha_composite(aura)
        # Crescent shape via mask
        mask = Image.new("L", (S, S), 0)
        md = ImageDraw.Draw(mask)
        md.ellipse((44, 34, 276, 286), fill=255)
        md.ellipse((12, 64, 212, 256), fill=0)
        body = Image.new("RGBA", (S, S), (255, 42, 48, 255))
        bd = ImageDraw.Draw(body)
        bd.ellipse((70, 52, 265, 265), fill=(255, 196, 52, 255))
        bd.ellipse((110, 82, 255, 240), fill=(255, 248, 190, 255))
        img.paste(body, (0, 0), mask)
        # Glowing star beside crescent
        pts = []
        for i in range(10):
            a = math.radians(i * 36 - 90)
            r = 34 if i % 2 == 0 else 14
            pts.append((115 + r * math.cos(a), 160 + r * math.sin(a)))
        d.polygon(pts, fill=(255, 252, 210, 255), outline=(255, 90, 30, 255))
    rendered.append(make_special_ball("crescent", draw_crescent))

    # 2. Balık Vuruşu (Leaping Metallic-Blue 3D Cartoon Fish)
    def draw_fish(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((30, 60, 290, 260), fill=(40, 200, 255, 140))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        # Tail fin
        d.polygon([(24, 108), (94, 160), (24, 212), (48, 160)], fill=(26, 130, 240, 255), outline=(10, 48, 110, 255))
        # Dorsal & belly fins
        d.polygon([(118, 96), (168, 52), (206, 104)], fill=(64, 210, 255, 255), outline=(10, 56, 120, 255))
        d.polygon([(130, 218), (168, 258), (200, 214)], fill=(64, 210, 255, 255), outline=(10, 56, 120, 255))
        # Fish body (sleek oval)
        d.ellipse((66, 94, 292, 226), fill=(36, 168, 255, 255), outline=(10, 46, 102, 255), width=7)
        # Silver belly highlight
        d.ellipse((94, 158, 274, 218), fill=(195, 244, 255, 220))
        # Top glossy specular
        d.ellipse((110, 106, 252, 142), fill=(175, 240, 255, 150))
        # Expressive cartoon eye
        d.ellipse((218, 122, 256, 160), fill=(255, 255, 255, 255), outline=(12, 30, 60, 255), width=5)
        d.ellipse((232, 132, 250, 150), fill=(16, 24, 42, 255))
        d.ellipse((236, 135, 242, 141), fill=(255, 255, 255, 255))
        # Grin
        d.arc((244, 158, 286, 194), 20, 140, fill=(10, 36, 80, 255), width=5)
    rendered.append(make_special_ball("fish", draw_fish))

    # 3. Muz Vuruşu (Glossy Golden-Yellow 3D Cartoon Banana)
    def draw_banana(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((42, 42, 278, 278), fill=(255, 220, 40, 140))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        mask = Image.new("L", (S, S), 0)
        md = ImageDraw.Draw(mask)
        md.ellipse((36, 26, 276, 286), fill=255)
        md.ellipse((-24, 62, 212, 258), fill=0)
        body = Image.new("RGBA", (S, S), (255, 216, 28, 255))
        bd = ImageDraw.Draw(body)
        bd.ellipse((90, 44, 268, 268), fill=(255, 242, 110, 255))
        img.paste(body, (0, 0), mask)
        d = ImageDraw.Draw(img)
        # Stem tips
        d.ellipse((128, 28, 166, 56), fill=(120, 74, 24, 255))
        d.ellipse((126, 262, 164, 290), fill=(120, 74, 24, 255))
        # Highlight arc
        d.arc((82, 54, 248, 258), -65, 65, fill=(255, 255, 225, 225), width=10)
    rendered.append(make_special_ball("banana", draw_banana))

    # 4. Şimşek Vuruşu (Crackling Golden-Cyan Lightning Bolt)
    def draw_lightning(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((36, 36, 284, 284), fill=(70, 215, 255, 170))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(20)))
        d = ImageDraw.Draw(img)
        bolt = [(194, 22), (82, 168), (156, 168), (118, 298), (242, 134), (168, 134)]
        d.polygon(bolt, fill=(255, 234, 48, 255), outline=(255, 130, 10, 255))
        inner = [(184, 52), (108, 156), (166, 156), (138, 262), (218, 146), (158, 146)]
        d.polygon(inner, fill=(255, 255, 230, 255))
    rendered.append(make_special_ball("lightning", draw_lightning))

    # 5. Anadolu Depremi / Meteor (Molten Volcanic Boulder)
    def draw_meteor(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((24, 24, 296, 296), fill=(255, 78, 12, 185))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(20)))
        d = ImageDraw.Draw(img)
        pts = [(160, 40), (248, 72), (278, 160), (238, 248), (154, 276), (72, 240), (44, 152), (84, 68)]
        d.polygon(pts, fill=(92, 46, 38, 255), outline=(255, 126, 22, 255))
        # Glowing lava cracks
        for crack in [[(90, 96), (158, 148), (236, 122)], [(158, 148), (144, 244)], [(158, 148), (222, 220)]]:
            d.line(crack, fill=(255, 156, 20, 255), width=12)
            d.line(crack, fill=(255, 248, 160, 255), width=5)
    rendered.append(make_special_ball("meteor", draw_meteor))

    # 6. Fırtına Kalkanı / Hortum (Spinning Emerald Wind Tornado)
    def draw_tornado(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((34, 34, 286, 286), fill=(36, 236, 172, 150))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        for i, (y, w) in enumerate([(62, 112), (108, 92), (154, 72), (200, 52), (244, 32)]):
            col = (52, 228, 168, 240) if i % 2 == 0 else (188, 255, 232, 245)
            d.ellipse((160 - w, y - 22, 160 + w, y + 22), fill=col, outline=(14, 108, 78, 255), width=5)
    rendered.append(make_special_ball("tornado", draw_tornado))

    # 7. Zaman Kırılması (Magical Golden-Purple Hourglass Orb)
    def draw_hourglass(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((28, 28, 292, 292), fill=(156, 76, 255, 165))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        d.ellipse((48, 48, 272, 272), fill=(68, 32, 138, 235), outline=(255, 218, 92, 255), width=10)
        d.polygon([(104, 88), (216, 88), (160, 160)], fill=(255, 216, 78, 255), outline=(255, 255, 220, 255))
        d.polygon([(160, 160), (216, 232), (104, 232)], fill=(120, 230, 255, 255), outline=(255, 255, 220, 255))
        d.rectangle((96, 78, 224, 96), fill=(255, 200, 48, 255))
        d.rectangle((96, 224, 224, 242), fill=(255, 200, 48, 255))
    rendered.append(make_special_ball("hourglass", draw_hourglass))

    # 8. Ses Duvarı / Roket (Sleek Supersonic Red-White Rocket)
    def draw_rocket(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((24, 68, 296, 252), fill=(72, 230, 255, 150))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(16)))
        d = ImageDraw.Draw(img)
        # Thruster flame
        d.polygon([(16, 160), (88, 122), (88, 198)], fill=(255, 120, 20, 255))
        d.polygon([(38, 160), (88, 138), (88, 182)], fill=(255, 245, 120, 255))
        # Fins
        d.polygon([(82, 118), (124, 64), (154, 118)], fill=(228, 34, 46, 255), outline=(90, 10, 18, 255))
        d.polygon([(82, 202), (124, 256), (154, 202)], fill=(228, 34, 46, 255), outline=(90, 10, 18, 255))
        # Rocket fuselage
        d.ellipse((74, 106, 296, 214), fill=(246, 250, 255, 255), outline=(28, 42, 68, 255), width=7)
        # Red nose cone
        d.pieslice((196, 106, 296, 214), -75, 75, fill=(232, 32, 44, 255), outline=(28, 42, 68, 255), width=6)
        # Cockpit window
        d.ellipse((152, 134, 204, 186), fill=(70, 200, 255, 255), outline=(28, 52, 92, 255), width=6)
        d.ellipse((164, 144, 180, 158), fill=(255, 255, 255, 230))
    rendered.append(make_special_ball("rocket", draw_rocket))

    # 9. Bozkurt Darbesi (Fierce Glowing Crimson-Orange Wolf Head)
    def draw_wolf(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((26, 26, 294, 294), fill=(255, 52, 24, 175))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        # Wolf silhouette facing right
        head = [(56, 120), (88, 56), (138, 100), (192, 86), (288, 146), (254, 182), (282, 214), (186, 236), (104, 244), (42, 190)]
        d.polygon(head, fill=(232, 42, 34, 255), outline=(255, 210, 82, 255))
        # Fierce glowing yellow eye
        d.polygon([(164, 124), (212, 138), (176, 156)], fill=(255, 246, 92, 255))
        # White fangs
        d.polygon([(228, 178), (240, 204), (250, 176)], fill=(255, 255, 255, 255))
        d.polygon([(204, 182), (216, 206), (226, 180)], fill=(255, 255, 255, 255))
    rendered.append(make_special_ball("wolf", draw_wolf))

    # 10. Gökkuşağı (Shimmering Rainbow Star Comet)
    def draw_rainbow(img, S):
        d = ImageDraw.Draw(img)
        colors = [(255, 52, 72, 220), (255, 162, 36, 220), (255, 236, 56, 220), (54, 226, 118, 220), (58, 168, 255, 220), (174, 82, 255, 220)]
        for i, col in enumerate(colors):
            r = 128 - i * 14
            d.ellipse((160 - r, 160 - r, 160 + r, 160 + r), fill=col)
        # Bright 5-point center star
        pts = []
        for i in range(10):
            a = math.radians(i * 36 - 90)
            r = 68 if i % 2 == 0 else 28
            pts.append((160 + r * math.cos(a), 160 + r * math.sin(a)))
        d.polygon(pts, fill=(255, 255, 245, 255), outline=(255, 190, 40, 255))
    rendered.append(make_special_ball("rainbow", draw_rainbow))

    # 11. Kartal Pençesi (Diving Golden Eagle)
    def draw_eagle(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((28, 28, 292, 292), fill=(255, 186, 36, 165))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        # Swept eagle wings & head facing right
        wings = [(32, 86), (138, 116), (204, 72), (288, 154), (222, 186), (144, 258), (94, 192), (38, 212), (76, 154)]
        d.polygon(wings, fill=(248, 178, 28, 255), outline=(120, 56, 8, 255))
        # White eagle head crest + sharp beak
        d.ellipse((188, 114, 266, 184), fill=(255, 252, 242, 255), outline=(92, 46, 10, 255), width=5)
        d.polygon([(256, 136), (300, 158), (254, 172)], fill=(255, 200, 20, 255), outline=(120, 56, 8, 255))
        d.ellipse((226, 136, 244, 154), fill=(24, 24, 34, 255))
    rendered.append(make_special_ball("eagle", draw_eagle))

    # 12. Çelik Duvar (Gleaming Steel Shield / Anvil Orb - Demir GK)
    def draw_anvil(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((30, 30, 290, 290), fill=(68, 210, 224, 150))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(18)))
        d = ImageDraw.Draw(img)
        shield = [(64, 60), (256, 60), (242, 198), (160, 276), (78, 198)]
        d.polygon(shield, fill=(76, 116, 146, 255), outline=(228, 248, 255, 255))
        inner = [(92, 86), (228, 86), (218, 184), (160, 242), (102, 184)]
        d.polygon(inner, fill=(44, 172, 186, 255))
        d.line((160, 86, 160, 242), fill=(235, 252, 255, 220), width=10)
        d.line((102, 152, 218, 152), fill=(235, 252, 255, 220), width=10)
    rendered.append(make_special_ball("anvil", draw_anvil))

    # 13. Sakura Fırtınası (Glowing Pink Cherry Blossom Shuriken — ALL Japan players)
    def draw_sakura(img, S):
        aura = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(aura).ellipse((24, 24, 296, 296), fill=(255, 96, 186, 175))
        img.alpha_composite(aura.filter(ImageFilter.GaussianBlur(20)))
        d = ImageDraw.Draw(img)
        for i in range(5):
            ang = math.radians(i * 72 - 90)
            cx = 160 + 72 * math.cos(ang)
            cy = 160 + 72 * math.sin(ang)
            # Petal polygon
            p1 = (160, 160)
            p2 = (160 + 96 * math.cos(ang - 0.38), 160 + 96 * math.sin(ang - 0.38))
            p3 = (160 + 126 * math.cos(ang - 0.12), 160 + 126 * math.sin(ang - 0.12))
            p4 = (160 + 106 * math.cos(ang), 160 + 106 * math.sin(ang))
            p5 = (160 + 126 * math.cos(ang + 0.12), 160 + 126 * math.sin(ang + 0.12))
            p6 = (160 + 96 * math.cos(ang + 0.38), 160 + 96 * math.sin(ang + 0.38))
            d.polygon([p1, p2, p3, p4, p5, p6], fill=(255, 162, 214, 255), outline=(212, 42, 128, 255))
        d.ellipse((128, 128, 192, 192), fill=(255, 244, 172, 255), outline=(235, 76, 148, 255), width=6)
    rendered.append(make_special_ball("sakura", draw_sakura))

    # Also save a packed contact sheet for reference
    sheet = Image.new("RGBA", (160 * 5, 160 * 3), (0, 0, 0, 0))
    for i, im in enumerate(rendered):
        sheet.paste(im, ((i % 5) * 160, (i // 5) * 160), im)
    sheet.save(os.path.join(ASSETS, "balls", "special_balls_sheet.png"))
    print(f"Built {len(rendered)} special ball sprites + special_balls_sheet.png!")


if __name__ == "__main__":
    build_aligned_turf()
    build_25d_goals()
    build_special_balls()
