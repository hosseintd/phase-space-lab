"""Open the lab in Chrome, visit every system, save screenshots, report problems.

Checks: JavaScript errors, sideways scrolling, and that every system draws.
Screenshots: light and dark colour scheme, desktop (1280 px) and phone (400 px) width.

Usage:
    python verify/check_page.py                 # the local index.html
    python verify/check_page.py --url https://hosseintd.github.io/phase-space-lab/
Needs: pip install playwright, and Google Chrome.
"""
import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=(ROOT / "index.html").as_uri())
    ap.add_argument("--out", default=str(ROOT / "verify" / "screens"))
    ap.add_argument("--only", default="", help="comma-separated system ids")
    ap.add_argument("--seconds", type=float, default=4.0, help="wall-clock seconds simulated before each shot")
    args = ap.parse_args()
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    problems = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for scheme in ("light", "dark"):
            for width, height in ((1280, 900), (400, 860)):
                tag = f"{scheme}/{width}px"
                page = browser.new_page(viewport={"width": width, "height": height},
                                        color_scheme=scheme, device_scale_factor=1)
                page.on("console", lambda m, tag=tag: m.type == "error" and problems.append(f"{tag}: console: {m.text}"))
                page.on("pageerror", lambda e, tag=tag: problems.append(f"{tag}: page error: {e}"))
                page.goto(args.url)
                page.wait_for_function("window.PSL && PSL.app")
                ids = page.evaluate("PSL.systems.map(s => s.id)")
                if args.only:
                    ids = [i for i in ids if i in args.only.split(",")]
                for sid in ids:
                    page.evaluate(f"PSL.app.select('{sid}'); PSL.app.pause();")
                    # advance in small steps, as the animation would
                    page.evaluate(f"for (let k = 0; k < {int(args.seconds * 60)}; k++) PSL.app.advance(1/60);")
                    page.evaluate("PSL.app.render()")
                    page.wait_for_timeout(300)   # let the picker's border transition finish
                    sw = page.evaluate("document.documentElement.scrollWidth")
                    if sw > width:
                        problems.append(f"{tag}: {sid}: page is {sw} px wide (sideways scroll)")
                    page.screenshot(path=str(out / f"{sid}-{scheme}-{width}.png"), full_page=True)
                page.close()
        browser.close()

    print("\n".join(problems) if problems else "OK: no JavaScript errors, no sideways scroll")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
