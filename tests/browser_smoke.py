"""Optional end-to-end test of the actual static build in a clean Chromium browser.

Install playwright and Chromium to run this non-runtime test.
Use CHROMIUM_PATH if Chromium is already installed on your machine.
"""
import argparse
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1] / "site")
p = parser.parse_args()
url = (p.site.resolve() / "index.html").as_uri()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for viewport in ({"width": 1280, "height": 940}, {"width": 390, "height": 844}):
        page = browser.new_page(viewport=viewport, offline=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        expect(page.locator("#dashboard")).to_be_visible()
        expect(page.locator("#station option")).to_have_count(2)
        page.locator("#station").select_option(label="Delhi")
        expect(page.locator("#cards")).to_contain_text("300 m")
        expect(page.locator("#cards")).to_contain_text("84 m")
        expect(page.locator("#comparison")).to_contain_text("216 m")
        expect(page.locator("#windows tr")).to_have_count(3)
        expect(page.locator("#seqRows tr")).to_have_count(3)
        expect(page.locator("#explain")).to_be_visible()
        expect(page.locator("#importance")).to_contain_text("2024 validation")
        page.locator("#horizon").select_option(value="6")
        expect(page.locator("#cards")).to_contain_text("500 m")
        page.locator("#station").select_option(label="Patna")
        expect(page.locator("#metrics tr")).to_have_count(3)
        old = page.locator("#verification").inner_text()
        page.locator("#replay").select_option(index=1)
        assert old != page.locator("#verification").inner_text(), "Replay control did not update"
        assert page.locator("html").evaluate("(el) => el.scrollWidth <= el.clientWidth"), "Page overflowed viewport"
        assert not errors, errors
        page.close()
    browser.close()
print("Offline Chromium: desktop and mobile application flows passed.")
