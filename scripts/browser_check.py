"""Use both pages in a real browser: python scripts/browser_check.py (needs playwright)

With FILM=file.webp it films itself, which is where the README's moving picture comes from.
"""

import functools
import http.server
import io
import os
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

DOCS = Path(__file__).resolve().parent.parent / "docs"
FILM = os.environ.get("FILM")
frames: list[tuple[bytes, int]] = []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def snap(page, ms):
    if FILM:
        frames.append((page.screenshot(type="png"), ms))


def race(page, ends, hold):
    for _ in range(24 if FILM else 0):
        page.wait_for_timeout(60)
        snap(page, 130)
    expect(page.locator("#said")).to_contain_text(ends, timeout=30_000)
    page.wait_for_timeout(150)
    snap(page, hold)


def tipster(page, base):
    page.goto(base + "tipster.html")
    expect(page.locator(".lane")).to_have_count(10)
    race(page, "The top ten made $90 on every $100", 2300)
    page.click("#go")
    race(page, "They lost $21 of every $100", 3200)
    page.fill("#many", "0")
    expect(page.locator("#manysay")).to_have_text("10 tipsters to pick from")
    expect(page.locator("#said")).to_contain_text("lost", timeout=30_000)
    page.click("#mix")
    expect(page.locator("#said")).not_to_be_empty(timeout=30_000)


def findings(page, base):
    page.goto(base)
    expect(page.locator("#mk")).to_have_text("466")
    page.wait_for_timeout(900)
    for seconds in (60, 30, 10, 1):
        page.click(f"[data-s='{seconds}']")
        page.wait_for_timeout(850)
        snap(page, 1100)
    expect(page.locator("#say")).to_contain_text("all over")
    expect(page.locator("#h1n")).to_have_text("9 times out of 31")
    expect(page.locator("#sc circle")).to_have_count(350)
    page.locator("#hunches").scroll_into_view_if_needed()


def save():
    from PIL import Image

    images = [Image.open(io.BytesIO(png)).convert("RGB") for png, _ in frames]
    images = [i.resize((960, round(i.height * 960 / i.width)), Image.LANCZOS) for i in images]
    images[0].save(FILM, save_all=True, append_images=images[1:], duration=[ms for _, ms in frames], loop=0, quality=66, method=5)
    print(f"filmed {len(frames)} frames, {os.path.getsize(FILM) // 1024} KB")


def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(DOCS)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base, errors = f"http://127.0.0.1:{server.server_port}/", []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1340, "height": 1010})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        tipster(page, base)
        findings(page, base)
        phone = browser.new_page(viewport={"width": 390, "height": 844})
        phone.on("pageerror", lambda e: errors.append(str(e)))
        for url in (base, base + "tipster.html"):
            phone.goto(url)
            phone.wait_for_timeout(700)
            wide = phone.evaluate("document.documentElement.scrollWidth")
            assert wide <= 391, f"{url} is {wide}px wide on a phone"
        browser.close()
    errors = [e for e in errors if "favicon" not in e]
    assert not errors, errors
    if FILM:
        save()
    print("both pages work")


if __name__ == "__main__":
    main()
