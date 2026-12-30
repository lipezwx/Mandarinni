"""Draws the tiles and taskbar icons for the Microsoft Store package from assets/icon-1024.png.

    python3 scripts/make-store-tiles.py      (needs Pillow)

Writes packaging/resources/appx/*.png, which electron-builder picks up by name.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "packaging" / "resources" / "appx"


def tile(icon, w, h, share):
    """The icon centred on a transparent w x h tile, `share` of the shorter side."""
    side = round(min(w, h) * share)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    img.alpha_composite(icon.resize((side, side), Image.LANCZOS), ((w - side) // 2, (h - side) // 2))
    return img


icon = Image.open(ROOT / "assets" / "icon-1024.png").convert("RGBA")
OUT.mkdir(parents=True, exist_ok=True)
for name, w, h, share in (("StoreLogo", 50, 50, 1), ("Square44x44Logo", 44, 44, 1),
                          ("Square150x150Logo", 150, 150, 0.7), ("Wide310x150Logo", 310, 150, 0.7)):
    tile(icon, w, h, share).save(OUT / f"{name}.png", optimize=True)
    tile(icon, w * 2, h * 2, share).save(OUT / f"{name}.scale-200.png", optimize=True)
for px in (16, 24, 32, 48, 256):  # "unplated" keeps Windows from drawing a square behind the taskbar icon
    tile(icon, px, px, 1).save(OUT / f"Square44x44Logo.targetsize-{px}_altform-unplated.png", optimize=True)
print(f"{len(list(OUT.glob('*.png')))} images in {OUT.relative_to(ROOT)}")
