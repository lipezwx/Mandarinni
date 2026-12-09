"""Draws the Mandarinni app icon and tray icon.

The mascot as a 1930s rubber-hose cartoon character: arched eyes, notched
bean pupils that rest on puffed cheeks, a hooked nose and a wide smile with
flicked corners. It fills an iOS-style squircle.

    python3 scripts/make-icons.py      (needs rsvg-convert, or pip install cairosvg)

Writes assets/icon.svg, icon-1024.png, icon-512.png, icon-192.png and tray.png.
"""
import math
import shutil
import subprocess
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / "assets"
INK = "#1a0c06"

# Body of the mandarin (icon coordinates)
CX, CY, R = 512, 566, 372


def squircle(size, n=5.0, steps=360):
    h = size / 2
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        x = h + h * math.copysign(abs(c) ** (2 / n), c)
        y = h + h * math.copysign(abs(s) ** (2 / n), s)
        pts.append(f"{x:.2f},{y:.2f}")
    return "M" + " L".join(pts) + " Z"


# The face, drawn in its own box (about 1184 x 1120) and placed on the body.
FACE_W = 855                  # width of the drawing inside that box
FACE_C = (588, 520)           # its centre
FACE = f'''
    <g fill="{INK}">
      <!-- pupils: notched beans that sit on the cheek line -->
      <path d="M268,330 C265,270 340,255 390,295 C450,345 495,420 505,500 C510,545 505,575 520,590
               C535,605 565,615 562,628 C555,640 530,615 500,605 C460,592 420,598 385,612
               C355,625 340,650 325,648 C310,645 345,610 352,580 C360,545 345,500 340,475
               C335,455 360,440 378,432 C390,425 380,412 355,408 C320,400 300,395 290,380
               C275,360 268,345 268,330 Z"/>
      <path d="M715,300 C712,245 790,228 845,268 C905,315 945,390 955,470 C960,510 958,540 972,560
               C985,575 1015,585 1010,597 C1003,608 985,585 955,575 C915,562 870,565 835,578
               C805,590 790,620 776,615 C765,610 795,585 800,560 C808,520 796,470 795,445
               C795,420 815,405 828,398 C838,390 828,380 805,378 C770,374 745,362 732,345
               C720,328 715,315 715,300 Z"/>
    </g>
    <g stroke="{INK}" stroke-width="26" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <!-- eye arches -->
      <path d="M172,326 C160,240 200,150 275,143 C352,136 422,196 468,276"/>
      <path d="M624,298 C610,228 642,112 712,108 C782,104 862,152 914,242"/>
      <!-- nose -->
      <path d="M654,612 C702,598 746,616 749,660 C751,700 712,722 642,726"/>
      <!-- smile with flicked corners -->
      <path d="M388,786 C424,868 522,928 640,931 C760,934 858,878 904,772"/>
      <path d="M330,802 Q368,798 388,786 Q392,756 406,736"/>
      <path d="M958,752 Q926,748 904,772 Q896,742 872,720"/>
    </g>'''


def face(scale_to, cx, cy):
    s = scale_to / FACE_W
    return (f'<g transform="translate({cx} {cy}) scale({s:.4f}) '
            f'translate({-FACE_C[0]} {-FACE_C[1]})">{FACE}</g>')


DEFS = '''
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a2c4c"/><stop offset="1" stop-color="#16111d"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff8a3a" stop-opacity="0.42"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="peel" cx="0.36" cy="0.30" r="0.78">
      <stop offset="0" stop-color="#ffbd6b"/><stop offset="0.5" stop-color="#f98a2c"/><stop offset="1" stop-color="#d4561a"/>
    </radialGradient>
    <radialGradient id="cheek" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff5d5d" stop-opacity="0.35"/><stop offset="1" stop-color="#ff5d5d" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7fd66f"/><stop offset="1" stop-color="#3f9f4a"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>'''


def pt(r, deg):
    return CX + r * math.cos(math.radians(deg)), CY + r * math.sin(math.radians(deg))


def arc(r, a0, a1):
    (x0, y0), (x1, y1) = pt(r, a0), pt(r, a1)
    return f"M{x0:.1f},{y0:.1f} A{r},{r} 0 0 1 {x1:.1f},{y1:.1f}"


def mandarin():
    top = CY - R
    return f'''
  <!-- stem and leaf -->
  <path d="M{CX - 20},{top + 14} C{CX - 22},{top - 30} {CX - 10},{top - 52} {CX + 6},{top - 60}
           C{CX + 22},{top - 52} {CX + 22},{top - 30} {CX + 20},{top + 14} Z"
        fill="#7a4524" stroke="{INK}" stroke-width="16" stroke-linejoin="round"/>
  <path d="M{CX + 10},{top - 34} C{CX + 60},{top - 110} {CX + 170},{top - 118} {CX + 222},{top - 82}
           C{CX + 180},{top - 10} {CX + 80},{top + 4} {CX + 10},{top - 34} Z"
        fill="url(#leaf)" stroke="{INK}" stroke-width="16" stroke-linejoin="round"/>
  <path d="M{CX + 34},{top - 38} C{CX + 90},{top - 62} {CX + 150},{top - 74} {CX + 198},{top - 80}"
        stroke="#2f7a3a" stroke-width="9" fill="none" stroke-linecap="round" opacity="0.8"/>
  <!-- body -->
  <circle cx="{CX}" cy="{CY}" r="{R}" fill="url(#peel)" stroke="{INK}" stroke-width="20"/>
  <path d="{arc(R - 34, 196, 232)}" stroke="#ffe0b0" stroke-width="24" fill="none" stroke-linecap="round" opacity="0.75"/>
  <circle cx="{pt(R - 34, 184)[0]:.0f}" cy="{pt(R - 34, 184)[1]:.0f}" r="12" fill="#ffe0b0" opacity="0.75"/>
  <g fill="#c9531a" opacity="0.45">
    <circle cx="{CX + 250}" cy="{CY + 170}" r="9"/><circle cx="{CX + 290}" cy="{CY + 90}" r="7"/>
    <circle cx="{CX + 200}" cy="{CY + 250}" r="7"/><circle cx="{CX - 250}" cy="{CY + 200}" r="8"/>
    <circle cx="{CX + 280}" cy="{CY - 170}" r="7"/>
  </g>
  <!-- warm cheeks under the face's cheek line -->
  <ellipse cx="{CX - 232}" cy="{CY + 84}" rx="86" ry="60" fill="url(#cheek)"/>
  <ellipse cx="{CX + 236}" cy="{CY + 74}" rx="86" ry="60" fill="url(#cheek)"/>
  {face(600, CX + 4, CY + 6)}'''


def icon_svg():
    sq = squircle(1024)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
{DEFS}
  <clipPath id="sq"><path d="{sq}"/></clipPath>
  <g clip-path="url(#sq)">
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <circle cx="{CX}" cy="{CY}" r="500" fill="url(#glow)"/>
    <ellipse cx="{CX}" cy="{CY + R + 24}" rx="{R * 0.78:.0f}" ry="26" fill="#000" opacity="0.32"/>
    {mandarin()}
    <rect width="1024" height="1024" fill="url(#sheen)"/>
  </g>
  <path d="{sq}" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="6"/>
</svg>
'''


def tray_svg():
    pad = 20
    side = 2 * R + 2 * pad + 100
    x0, y0 = CX - side / 2, CY - R - 120
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {side} {side}" width="64" height="64">
{DEFS}
  {mandarin()}
</svg>
'''


def render(svg_path, png_path, size):
    if shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(png_path), str(svg_path)], check=True)
    else:
        import cairosvg
        cairosvg.svg2png(url=str(svg_path), write_to=str(png_path), output_width=size, output_height=size)


if __name__ == "__main__":
    svg = ASSETS / "icon.svg"
    svg.write_text(icon_svg())
    for s in (1024, 512, 192):
        render(svg, ASSETS / f"icon-{s}.png", s)
    tray = Path("/tmp/mandarinni-tray.svg")
    tray.write_text(tray_svg())
    render(tray, ASSETS / "tray.png", 64)
    print("icons written to", ASSETS)
