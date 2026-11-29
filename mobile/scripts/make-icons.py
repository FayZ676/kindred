"""Draws Kindred's app icons: the K, in Averia Serif Libre Bold, on cream.

Run from mobile/:  python3 scripts/make-icons.py
Writes into assets/images/. Change CREAM or INK here and run it again.
"""

from PIL import Image, ImageDraw, ImageFont

CREAM = (243, 236, 223)
INK = (31, 29, 26)
FONT = "assets/fonts/AveriaSerifLibre-Bold.ttf"
OUT = "assets/images"


def draw_k(size, height_ratio, color, background=None):
    """A square image with the K centred by its outline (not its line box),
    the letter's height being height_ratio of the image."""
    image = Image.new("RGBA", (size, size), background + (255,) if background else (0, 0, 0, 0))
    # Find the font size that gives the wanted letter height.
    probe = ImageFont.truetype(FONT, 1000)
    left, top, right, bottom = probe.getbbox("K")
    font = ImageFont.truetype(FONT, round(1000 * size * height_ratio / (bottom - top)))
    left, top, right, bottom = font.getbbox("K")
    x = (size - (right - left)) / 2 - left
    y = (size - (bottom - top)) / 2 - top
    ImageDraw.Draw(image).text((x, y), "K", font=font, fill=color + (255,))
    return image


# iOS / App Store: 1024px, no transparency (Apple rejects alpha in app icons).
draw_k(1024, 0.56, INK, CREAM).convert("RGB").save(f"{OUT}/icon.png")

# Android adaptive icon: the launcher crops the foreground to its centre
# ~66%, so the K is smaller there; the background is plain cream.
draw_k(512, 0.36, INK).save(f"{OUT}/android-icon-foreground.png")
Image.new("RGB", (512, 512), CREAM).save(f"{OUT}/android-icon-background.png")
# Themed (monochrome) icons use only the shape; Android recolours it.
draw_k(432, 0.36, (255, 255, 255)).save(f"{OUT}/android-icon-monochrome.png")

# Splash screen: the K alone, on the cream background set in app.json.
draw_k(400, 0.8, INK).save(f"{OUT}/splash-icon.png")

# Web favicon.
draw_k(48, 0.6, INK, CREAM).save(f"{OUT}/favicon.png")

print("Icons written to", OUT)
