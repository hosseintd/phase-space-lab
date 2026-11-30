"""Make the pictures of the repository from the lab itself.

- assets/<id>.png : the two views of each system, in a representative state
- assets/preview.gif : a short loop through four systems (for the README)

Every frame is a screenshot of index.html in Chrome, driven through PSL.app.
Usage: python tools/make_media.py      (needs playwright, Pillow, Google Chrome)
"""
import io
import pathlib

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"

# id: (settings, wall-clock seconds to run at 1x before the picture)
STILLS = {
    "box": ({"preset": "cloud"}, 8.0),
    "ring": ({"preset": "A"}, 4.0),
    "pendulum": ({"model": "pend", "preset": "big"}, 25.0),
    "rotor": ({"preset": "chaos", "K": 1.5}, 4.0),
    "ball": ({"e": 0.8, "k": 0}, 1.3),
    "disks": ({"preset": "same", "n": 400}, 6.0),
    "kac": ({"n": 200, "mu": 0.1, "shuffle": False}, 12.0),
}

# GIF segments: (id, settings, caption, frames, wall seconds per frame)
SEGMENTS = [
    ("ring", {"preset": "A"}, "Ring: the fast edge races ahead and wraps around", 26, 0.3),
    ("pendulum", {"model": "pend", "preset": "big"}, "Pendulum: big swings lag, the cloud winds up", 22, 0.9),
    ("rotor", {"preset": "chaos", "K": 1.5}, "Kicked rotor: chaos stretches and folds", 16, 1 / 3),
    ("disks", {"preset": "same", "n": 400}, "Hard disks: equal speeds become Maxwell–Boltzmann", 18, 0.25),
]
GIF_WIDTH = 680
FRAME_MS = 110
HOLD_MS = 1300


def font(size, bold=False):
    name = "segoeuib.ttf" if bold else "segoeui.ttf"
    try:
        return ImageFont.truetype(name, size)
    except OSError:
        return ImageFont.load_default()


def shot(page):
    return Image.open(io.BytesIO(page.locator(".views").screenshot())).convert("RGB")


def setup(page, sid, settings):
    page.evaluate(f"PSL.app.select('{sid}'); PSL.app.pause();")
    for k, v in settings.items():
        page.evaluate("([k, v]) => PSL.app.setParam(k, v)", [k, v])
    page.evaluate("PSL.app.reset()")


def run(page, seconds):
    frames = max(1, round(seconds * 60))
    page.evaluate(f"for (let i = 0; i < {frames}; i++) PSL.app.advance(1/60); PSL.app.render();")


def captioned(img, text):
    scale = GIF_WIDTH / img.width
    img = img.resize((GIF_WIDTH, round(img.height * scale)), Image.LANCZOS)
    bar = 34
    out = Image.new("RGB", (img.width, img.height + bar), (255, 255, 255))
    out.paste(img, (0, bar))
    d = ImageDraw.Draw(out)
    d.text((12, 7), text, fill=(25, 25, 25), font=font(17, bold=True))
    return out


def main():
    ASSETS.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1100, "height": 900}, color_scheme="light", device_scale_factor=1)
        page.goto((ROOT / "index.html").as_uri())
        page.wait_for_function("window.PSL && PSL.app")

        for sid, (settings, seconds) in STILLS.items():
            setup(page, sid, settings)
            run(page, seconds)
            page.wait_for_timeout(250)
            shot(page).save(ASSETS / f"{sid}.png", optimize=True)
            print("saved", f"assets/{sid}.png")

        frames, durations = [], []
        for sid, settings, caption, n, dt in SEGMENTS:
            setup(page, sid, settings)
            page.evaluate("PSL.app.render()")
            page.wait_for_timeout(250)
            for i in range(n):
                frames.append(captioned(shot(page), caption))
                durations.append(HOLD_MS if i in (0, n - 1) else FRAME_MS)
                run(page, dt)
        browser.close()

    pal = [f.quantize(colors=64, method=Image.MEDIANCUT, dither=Image.NONE) for f in frames]
    pal[0].save(ASSETS / "preview.gif", save_all=True, append_images=pal[1:], duration=durations, loop=0, optimize=True)
    size = (ASSETS / "preview.gif").stat().st_size / 1e6
    print(f"saved assets/preview.gif: {len(frames)} frames, {size:.1f} MB")


if __name__ == "__main__":
    main()
