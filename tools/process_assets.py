#!/usr/bin/env python3
"""
GoalGemini — Otomatik Sprite, Portre, Efekt ve UI Görsel İşleme Boru Hattı
- Flood-fill tabanlı dış arka plan temizleme (beyaz forma/gözleri korur)
- Karakter animasyon karelerinde ana gövde izolasyonu ve ayak tabanı hizalama
- 2x supersampled 3D-cartoon hacimli efekt, buton ve ikon PNG üretimi
"""
import os
import math
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "assets", "raw")
ASSETS = os.path.join(ROOT, "assets")


def ensure_dir(path):
    os.makedirs(path, exist_ok=True)


def remove_white_bg_floodfill(img, thresh=236, soft_band=24):
    """Flood-fill from borders to remove exterior white/near-white background without touching interior whites."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = bytearray(w * h)
    q = deque()

    def is_bg_candidate(r, g, b, a):
        if a < 10:
            return True
        # Near-white or very low-saturation bright background
        mn = min(r, g, b)
        mx = max(r, g, b)
        return mn >= thresh and (mx - mn) <= 22

    # Seed from all 4 borders
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg_candidate(r, g, b, a):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, a = px[x, y]
            if is_bg_candidate(r, g, b, a):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = px[nx, ny]
                    if is_bg_candidate(r, g, b, a):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Soft feather 1-2px fringe adjacent to transparent pixels
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            mn = min(r, g, b)
            mx = max(r, g, b)
            if mn >= thresh - soft_band and (mx - mn) <= 28:
                # Check if touches transparent pixel
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    lum = (r + g + b) / 3.0
                    new_a = int(max(0, min(255, (thresh - lum) / max(1, soft_band) * 255)))
                    px[x, y] = (r, g, b, min(a, new_a))

    return rgba


def keep_largest_component(rgba, min_ratio=0.14):
    """Keep the main connected component (and any large components >= min_ratio of max) to strip stray balls."""
    w, h = rgba.size
    px = rgba.load()
    labels = [0] * (w * h)
    comp_sizes = [0]
    cur_label = 0

    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if labels[idx] == 0 and px[x, y][3] > 20:
                cur_label += 1
                size = 0
                q = deque([(x, y)])
                labels[idx] = cur_label
                while q:
                    cx, cy = q.popleft()
                    size += 1
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if labels[nidx] == 0 and px[nx, ny][3] > 20:
                                labels[nidx] = cur_label
                                q.append((nx, ny))
                comp_sizes.append(size)

    if cur_label <= 1:
        return rgba

    max_size = max(comp_sizes[1:])
    keep = {i for i in range(1, cur_label + 1) if comp_sizes[i] >= max_size * min_ratio}
    for y in range(h):
        for x in range(w):
            lbl = labels[y * w + x]
            if lbl != 0 and lbl not in keep:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def fit_cell(rgba, target_w, target_h, bottom_pad=12, align_bottom=True):
    bbox = rgba.getbbox()
    out = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    if not bbox:
        return out
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    max_w = target_w - 20
    max_h = target_h - bottom_pad - 12
    scale = min(max_w / cw, max_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.LANCZOS)
    ox = (target_w - nw) // 2
    oy = (target_h - bottom_pad - nh) if align_bottom else (target_h - nh) // 2
    out.paste(resized, (ox, oy), resized)
    return out


def process_backgrounds():
    print("Processing stadium, turf, cover, and world map...")
    # Cover art (1920x1080)
    cov = Image.open(os.path.join(RAW, "cover_art.jpg")).convert("RGB")
    cov = cov.resize((1920, 1080), Image.LANCZOS)
    cov.save(os.path.join(ASSETS, "ui", "cover_art.jpg"), quality=90)

    # Stadium stands (1920x540 upper backdrop)
    stands = Image.open(os.path.join(RAW, "stadium_stands.jpg")).convert("RGB")
    stands = stands.resize((1920, 640), Image.LANCZOS)
    stands.save(os.path.join(ASSETS, "stadiums", "pro_stands.jpg"), quality=88)

    # Stadium turf: full + cropped grass field
    turf_full = Image.open(os.path.join(RAW, "stadium_turf.jpg")).convert("RGB")
    tw, th = turf_full.size
    # Crop the lush grass pitch region cleanly (roughly y: 38%..98%, x: 3%..97%)
    grass = turf_full.crop((int(tw * 0.03), int(th * 0.37), int(tw * 0.97), int(th * 0.98)))
    grass = grass.resize((2400, 960), Image.LANCZOS)
    grass.save(os.path.join(ASSETS, "fields", "turf_pro.jpg"), quality=90)

    # World map
    wmap = Image.open(os.path.join(RAW, "world_map.jpg")).convert("RGB")
    wmap = wmap.resize((1920, 1080), Image.LANCZOS)
    wmap.save(os.path.join(ASSETS, "stadiums", "world_map.jpg"), quality=88)


def process_portraits():
    print("Processing 24 player portraits (Turkey + Japan)...")
    jobs = [
        ("turkey_portraits_1.png", "tr", 1),
        ("turkey_portraits_2.png", "tr", 7),
        ("japan_portraits_1.png", "jp", 1),
        ("japan_portraits_2.png", "jp", 7),
    ]
    for fname, prefix, start_idx in jobs:
        img = Image.open(os.path.join(RAW, fname))
        w, h = img.size
        cw, ch = w // 3, h // 2
        idx = start_idx
        for r in range(2):
            for c in range(3):
                cell = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                clean = remove_white_bg_floodfill(cell, thresh=238, soft_band=20)
                fitted = fit_cell(clean, 256, 256, bottom_pad=6, align_bottom=True)
                out_path = os.path.join(ASSETS, "portraits", f"{prefix}_{idx:02d}.png")
                fitted.save(out_path, optimize=True)
                idx += 1


def process_action_sheets():
    print("Processing character & goalkeeper action sprite sheets...")
    sheets = [
        ("turkey_outfield_sheet.png", "turkey_outfield.png", 4, 3, 256, 256),
        ("japan_outfield_sheet.png", "japan_outfield.png", 4, 3, 256, 256),
        ("turkey_gk_sheet.png", "turkey_gk.png", 4, 2, 256, 256),
        ("japan_gk_sheet.png", "japan_gk.png", 4, 2, 256, 256),
    ]
    for src, dst, cols, rows, fw, fh in sheets:
        img = Image.open(os.path.join(RAW, src))
        w, h = img.size
        cw, ch = w // cols, h // rows
        out_sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
        for r in range(rows):
            for c in range(cols):
                cell = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                clean = remove_white_bg_floodfill(cell, thresh=236, soft_band=24)
                # Strip disconnected stray balls in action frames
                clean = keep_largest_component(clean, min_ratio=0.18)
                fitted = fit_cell(clean, fw, fh, bottom_pad=14, align_bottom=True)
                out_sheet.paste(fitted, (c * fw, r * fh), fitted)
        out_sheet.save(os.path.join(ASSETS, "animations", dst), optimize=True)


def process_goals_and_balls():
    print("Processing goals and balls...")
    img = Image.open(os.path.join(RAW, "goals_and_balls.png"))
    w, h = img.size
    cw, ch = w // 3, h // 2

    # Top row: 3 goal net states
    for c in range(3):
        cell = img.crop((c * cw, 0, (c + 1) * cw, ch))
        clean = remove_white_bg_floodfill(cell, thresh=240, soft_band=18)
        fitted = fit_cell(clean, 360, 320, bottom_pad=10, align_bottom=True)
        fitted.save(os.path.join(ASSETS, "goals", f"goal_{c}.png"), optimize=True)

    # Bottom row: 3 balls
    ball_names = ["ball_classic.png", "ball_gold.png", "ball_fire.png"]
    for c, bname in enumerate(ball_names):
        cell = img.crop((c * cw, ch, (c + 1) * cw, 2 * ch))
        clean = remove_white_bg_floodfill(cell, thresh=238, soft_band=20)
        fitted = fit_cell(clean, 128, 128, bottom_pad=4, align_bottom=False)
        fitted.save(os.path.join(ASSETS, "balls", bname), optimize=True)


def draw_glossy_circle(size, top_col, bot_col, rim_col=(255, 255, 255, 220)):
    s = size * 2
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = int(s * 0.06)
    cx, cy = s // 2, s // 2
    rad = s // 2 - pad

    # Outer drop glow / rim
    draw.ellipse((pad - 4, pad - 4, s - pad + 4, s - pad + 4), fill=(10, 18, 35, 160))
    # Gradient fill
    for y in range(pad, s - pad):
        t = (y - pad) / max(1, (s - 2 * pad))
        r = int(top_col[0] * (1 - t) + bot_col[0] * t)
        g = int(top_col[1] * (1 - t) + bot_col[1] * t)
        b = int(top_col[2] * (1 - t) + bot_col[2] * t)
        dy = y - cy
        if abs(dy) <= rad:
            dx = int(math.sqrt(max(0, rad * rad - dy * dy)))
            draw.line((cx - dx, y, cx + dx, y), fill=(r, g, b, 255))

    # Glossy top highlight
    hl = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.ellipse((int(s * 0.18), int(s * 0.10), int(s * 0.82), int(s * 0.48)), fill=(255, 255, 255, 115))
    hl = hl.filter(ImageFilter.GaussianBlur(radius=6))
    img = Image.alpha_composite(img, hl)

    # Crisp rim
    draw = ImageDraw.Draw(img)
    draw.ellipse((pad, pad, s - pad, s - pad), outline=rim_col, width=max(4, s // 32))
    return img.resize((size, size), Image.LANCZOS)


def draw_glossy_pill(w, h, top_col, bot_col, rim_col=(255, 255, 255, 210)):
    sw, sh = w * 2, h * 2
    img = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    pad = 10
    rad = (sh - 2 * pad) // 2

    # Base rounded rect mask
    mask = Image.new("L", (sw, sh), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((pad, pad, sw - pad, sh - pad), radius=rad, fill=255)

    grad = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(pad, sh - pad):
        t = (y - pad) / max(1, (sh - 2 * pad))
        r = int(top_col[0] * (1 - t) + bot_col[0] * t)
        g = int(top_col[1] * (1 - t) + bot_col[1] * t)
        b = int(top_col[2] * (1 - t) + bot_col[2] * t)
        gd.line((pad, y, sw - pad, y), fill=(r, g, b, 255))

    # Bottom bevel shadow
    shadow = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((pad, pad + 8, sw - pad, sh - pad + 8), radius=rad, fill=(5, 10, 22, 165))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=6))
    img = Image.alpha_composite(img, shadow)

    body = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    body.paste(grad, (0, 0), mask)
    img = Image.alpha_composite(img, body)

    # Top gloss
    hl = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.rounded_rectangle((pad + 14, pad + 6, sw - pad - 14, sh // 2), radius=rad // 2, fill=(255, 255, 255, 95))
    hl = hl.filter(ImageFilter.GaussianBlur(radius=5))
    img = Image.alpha_composite(img, hl)

    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((pad, pad, sw - pad, sh - pad), radius=rad, outline=rim_col, width=5)
    return img.resize((w, h), Image.LANCZOS)


def generate_ui_and_icons():
    print("Rendering glossy 3D-cartoon UI controls, panels, and icons...")
    # Pill buttons
    draw_glossy_pill(360, 86, (46, 228, 122), (16, 146, 74)).save(os.path.join(ASSETS, "ui", "btn_green.png"))
    draw_glossy_pill(360, 86, (255, 86, 72), (185, 24, 34)).save(os.path.join(ASSETS, "ui", "btn_red.png"))
    draw_glossy_pill(360, 86, (66, 166, 255), (22, 86, 198)).save(os.path.join(ASSETS, "ui", "btn_blue.png"))
    draw_glossy_pill(360, 86, (255, 208, 62), (218, 128, 14)).save(os.path.join(ASSETS, "ui", "btn_gold.png"))

    # Action buttons A (emerald-cyan) and B (crimson-gold)
    draw_glossy_circle(160, (54, 232, 134), (14, 138, 72), (220, 255, 235, 240)).save(os.path.join(ASSETS, "ui", "btn_a.png"))
    draw_glossy_circle(160, (255, 118, 44), (206, 28, 36), (255, 238, 190, 240)).save(os.path.join(ASSETS, "ui", "btn_b.png"))

    # Joystick base & knob
    jb = Image.new("RGBA", (240, 240), (0, 0, 0, 0))
    jbd = ImageDraw.Draw(jb)
    jbd.ellipse((10, 10, 230, 230), fill=(12, 24, 48, 135), outline=(140, 210, 255, 200), width=6)
    jbd.ellipse((28, 28, 212, 212), outline=(255, 255, 255, 70), width=3)
    jb.save(os.path.join(ASSETS, "ui", "joy_base.png"))

    draw_glossy_circle(104, (96, 192, 255), (28, 92, 188), (235, 248, 255, 235)).save(os.path.join(ASSETS, "ui", "joy_knob.png"))

    # Ground shadow sprite (soft volumetric oval)
    sh = Image.new("RGBA", (160, 64), (0, 0, 0, 0))
    shd = ImageDraw.Draw(sh)
    shd.ellipse((16, 12, 144, 52), fill=(6, 18, 8, 135))
    sh = sh.filter(ImageFilter.GaussianBlur(radius=8))
    sh.save(os.path.join(ASSETS, "ui", "shadow.png"))

    # Small circular icon buttons (speaker, fullscreen, pause)
    def make_icon_btn(top_c, bot_c, draw_fn, out_name):
        base = draw_glossy_circle(96, top_c, bot_c)
        d = ImageDraw.Draw(base)
        draw_fn(d)
        base.save(os.path.join(ASSETS, "icons", out_name))

    def draw_speaker_all(d):
        d.polygon([(26, 38), (40, 38), (54, 24), (54, 72), (40, 58), (26, 58)], fill=(255, 255, 255, 245))
        d.arc((50, 32, 70, 64), -55, 55, fill=(255, 255, 255, 240), width=5)
        d.arc((56, 22, 82, 74), -55, 55, fill=(255, 255, 255, 220), width=5)

    def draw_speaker_sfx(d):
        d.polygon([(26, 38), (40, 38), (54, 24), (54, 72), (40, 58), (26, 58)], fill=(255, 255, 255, 245))
        d.arc((50, 32, 70, 64), -55, 55, fill=(255, 232, 110, 245), width=5)

    def draw_speaker_mute(d):
        d.polygon([(24, 38), (38, 38), (52, 24), (52, 72), (38, 58), (24, 58)], fill=(230, 235, 245, 210))
        d.line((58, 34, 76, 62), fill=(255, 90, 90, 255), width=6)
        d.line((76, 34, 58, 62), fill=(255, 90, 90, 255), width=6)

    def draw_fullscreen(d):
        # 4 corner brackets
        for pts in [
            [(26, 40), (26, 26), (40, 26)],
            [(56, 26), (70, 26), (70, 40)],
            [(26, 56), (26, 70), (40, 70)],
            [(56, 70), (70, 70), (70, 56)],
        ]:
            d.line(pts, fill=(255, 255, 255, 245), width=6)

    def draw_pause(d):
        d.rounded_rectangle((31, 26, 43, 70), radius=4, fill=(255, 255, 255, 245))
        d.rounded_rectangle((53, 26, 65, 70), radius=4, fill=(255, 255, 255, 245))

    make_icon_btn((62, 168, 255), (22, 82, 192), draw_speaker_all, "icon_sound_all.png")
    make_icon_btn((255, 196, 56), (206, 118, 18), draw_speaker_sfx, "icon_sound_sfx.png")
    make_icon_btn((128, 142, 166), (62, 72, 92), draw_speaker_mute, "icon_sound_mute.png")
    make_icon_btn((156, 98, 255), (86, 38, 196), draw_fullscreen, "icon_fullscreen.png")
    make_icon_btn((255, 178, 48), (206, 96, 16), draw_pause, "icon_pause.png")

    # Turkey & Japan glossy circular flag badges
    tr_flag = draw_glossy_circle(96, (238, 34, 46), (174, 12, 24), (255, 232, 180, 245))
    td = ImageDraw.Draw(tr_flag)
    td.ellipse((24, 24, 62, 72), fill=(255, 255, 255, 245))
    td.ellipse((34, 30, 66, 66), fill=(214, 22, 34, 255))
    # 5-point star
    pts = []
    for i in range(10):
        ang = math.radians(i * 36 - 18)
        rad = 11 if i % 2 == 0 else 4.5
        pts.append((66 + rad * math.cos(ang), 48 + rad * math.sin(ang)))
    td.polygon(pts, fill=(255, 255, 255, 250))
    tr_flag.save(os.path.join(ASSETS, "icons", "flag_tr.png"))

    jp_flag = draw_glossy_circle(96, (252, 252, 255), (218, 226, 240), (140, 180, 255, 245))
    jd = ImageDraw.Draw(jp_flag)
    jd.ellipse((28, 28, 68, 68), fill=(218, 26, 48, 250))
    jp_flag.save(os.path.join(ASSETS, "icons", "flag_jp.png"))

    # Coin icon
    coin = draw_glossy_circle(64, (255, 232, 92), (216, 138, 12), (255, 250, 200, 255))
    cd = ImageDraw.Draw(coin)
    cd.ellipse((14, 14, 50, 50), outline=(255, 246, 168, 220), width=3)
    coin.save(os.path.join(ASSETS, "icons", "icon_coin.png"))


def generate_vfx_sprites():
    print("Rendering volumetric 3D-cartoon special shot & combat VFX sprites...")

    def make_radial_vfx(size, layers, filename):
        s = size * 2
        img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        cx, cy = s // 2, s // 2
        for rad, col, blur in layers:
            layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=col)
            if blur > 0:
                layer = layer.filter(ImageFilter.GaussianBlur(radius=blur))
            img = Image.alpha_composite(img, layer)
        img.resize((size, size), Image.LANCZOS).save(os.path.join(ASSETS, "effects", filename))

    # Fireball / Kızıl Hilal aura
    make_radial_vfx(192, [
        (170, (255, 42, 16, 130), 22),
        (130, (255, 118, 24, 210), 14),
        (85, (255, 216, 68, 245), 8),
        (46, (255, 255, 230, 255), 4),
    ], "vfx_fire.png")

    # Ice / Buz Fırtınası
    make_radial_vfx(192, [
        (168, (30, 170, 255, 130), 20),
        (124, (110, 230, 255, 200), 12),
        (76, (215, 250, 255, 245), 6),
        (40, (255, 255, 255, 255), 3),
    ], "vfx_ice.png")

    # Lightning / Şimşek
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    glow = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((44, 44, 340, 340), fill=(60, 180, 255, 145))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=24))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    for ang in range(0, 360, 45):
        r1 = math.radians(ang)
        r2 = math.radians(ang + 18)
        pts = [
            (192, 192),
            (192 + 75 * math.cos(r1), 192 + 75 * math.sin(r1)),
            (192 + 115 * math.cos(r2), 192 + 115 * math.sin(r2)),
            (192 + 165 * math.cos(r1), 192 + 165 * math.sin(r1)),
        ]
        d.line(pts, fill=(255, 246, 120, 255), width=10)
        d.line(pts, fill=(255, 255, 255, 255), width=4)
    img.resize((192, 192), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "vfx_lightning.png"))

    # Sakura Fırtınası (pink glowing petals)
    img = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    glow = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((40, 40, 344, 344), fill=(255, 110, 190, 140))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=24))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    for i in range(10):
        ang = math.radians(i * 36)
        px = 192 + 108 * math.cos(ang)
        py = 192 + 108 * math.sin(ang)
        d.ellipse((px - 24, py - 14, px + 24, py + 14), fill=(255, 185, 225, 245))
        d.ellipse((px - 12, py - 7, px + 12, py + 7), fill=(255, 242, 250, 255))
    img.resize((192, 192), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "vfx_sakura.png"))

    # Tornado / Wind
    make_radial_vfx(192, [
        (166, (40, 225, 150, 115), 22),
        (120, (130, 255, 200, 175), 14),
        (72, (230, 255, 245, 225), 8),
    ], "vfx_tornado.png")

    # Impact comic starburst
    img = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pts = []
    for i in range(16):
        ang = math.radians(i * 22.5)
        rad = 114 if i % 2 == 0 else 52
        pts.append((128 + rad * math.cos(ang), 128 + rad * math.sin(ang)))
    d.polygon(pts, fill=(255, 188, 36, 240))
    pts2 = []
    for i in range(16):
        ang = math.radians(i * 22.5 + 11.25)
        rad = 78 if i % 2 == 0 else 32
        pts2.append((128 + rad * math.cos(ang), 128 + rad * math.sin(ang)))
    d.polygon(pts2, fill=(255, 252, 210, 255))
    img.resize((128, 128), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "vfx_impact.png"))

    # Dizzy stars
    img = Image.new("RGBA", (256, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for sx, sy, sr in [(48, 64, 24), (128, 36, 28), (208, 64, 24)]:
        pts = []
        for i in range(10):
            ang = math.radians(i * 36 - 90)
            rad = sr if i % 2 == 0 else sr * 0.44
            pts.append((sx + rad * math.cos(ang), sy + rad * math.sin(ang)))
        d.polygon(pts, fill=(255, 230, 56, 255), outline=(210, 120, 10, 255))
    img.resize((128, 64), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "vfx_stars.png"))

    # Dust puff
    img = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for cx, cy, r in [(74, 106, 42), (114, 102, 46), (96, 76, 38)]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(244, 238, 224, 195))
    img = img.filter(ImageFilter.GaussianBlur(radius=6))
    img.resize((96, 96), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "vfx_dust.png"))

    # Active captain ground ring indicator
    ring = Image.new("RGBA", (256, 128), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.ellipse((16, 20, 240, 108), outline=(255, 224, 62, 245), width=12)
    rd.ellipse((28, 28, 228, 100), outline=(255, 255, 255, 210), width=4)
    ring.resize((128, 64), Image.LANCZOS).save(os.path.join(ASSETS, "effects", "captain_ring.png"))


def main():
    for sub in ["portraits", "animations", "goals", "balls", "stadiums", "fields", "effects", "ui", "icons", "atlases"]:
        ensure_dir(os.path.join(ASSETS, sub))
    process_backgrounds()
    process_portraits()
    process_action_sheets()
    process_goals_and_balls()
    generate_ui_and_icons()
    generate_vfx_sprites()
    print("All visual assets processed successfully!")


if __name__ == "__main__":
    main()
