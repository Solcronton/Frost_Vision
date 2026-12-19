"""Offline tests of the real site, including a directory extracted from a release ZIP."""
import argparse
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--site", type=Path, default=Path(__file__).resolve().parents[1] / "site")
url = (parser.parse_args().site.resolve() / "index.html").as_uri()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width in (1280, 820, 390, 320):
        page = browser.new_page(viewport={"width": width, "height": 900}, offline=True,
                                reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("requestfailed", lambda req: errors.append(req.url) if req.failure != "net::ERR_ABORTED" else None)
        observed = (datetime.now(timezone.utc) - timedelta(minutes=10)).strftime("%Y-%m-%d %H:%M")
        fixture = f"station,valid,vsby\nVIDP,{observed},2.17\nVEPT,{observed},0.99\n"
        page.route("https://mesonet.agron.iastate.edu/**", lambda route: route.fulfill(
            content_type="text/plain", headers={"Access-Control-Allow-Origin": "*"}, body=fixture))
        page.goto(url)
        expect(page.locator(".recent-card strong")).to_have_count(2)
        el = page.locator
        expect(el("#dashboard")).to_be_visible()
        expect(el("#station option")).to_have_count(2)
        if os.environ.get("REPLAY_SCREENSHOTS"):
            folder = Path(os.environ["REPLAY_SCREENSHOTS"])
            folder.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=folder / f"replay-{width}.jpg", quality=83, full_page=True)
        expect(el("#replay option")).to_have_count(59)
        expect(el("#distance")).to_contain_text("47.4")
        expect(el("#overall")).to_contain_text("31.97% lower")
        page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable: true})")
        el("#share").click()
        expect(el("#copy-url")).to_be_visible()
        replay_url = el("#copy-url").input_value()
        assert "station=42181099999" in replay_url and "h=1" in replay_url
        page.goto(replay_url)
        expect(el("#distance")).to_contain_text("47.4")
        expect(el("#windows tr")).to_have_count(3)
        expect(el("#windows td:nth-child(5)")).to_have_text(["Hidden"]*3)
        expect(el("#legend")).not_to_contain_text("Observed")
        el("#fv-reveal").click()
        expect(el("#observed")).to_contain_text("100 m")
        expect(el("#comparison")).to_contain_text("52.6 m")
        expect(el("#legend")).to_contain_text("Observed")
        el("#horizon").select_option("6")
        expect(el("#fv-windows button[aria-pressed=true]")).to_contain_text("660.9")
        expect(el("#legend")).not_to_contain_text("Observed")
        el("#fv-windows button").nth(1).click()
        expect(el("#horizon")).to_have_value("3")
        el(".replay-evidence > summary").click()
        el("#range").check()
        expect(el("#chart svg line[opacity]")).to_have_count(3)
        el("#chart button").first.press("Enter")
        expect(el("#horizon")).to_have_value("1")
        el("#station").select_option("42492099999")
        expect(el("#metrics tr")).to_have_count(3)
        expect(el("#importance")).to_contain_text("2024 validation")
        old = el("#verification").inner_text()
        el("#replay").select_option(index=1)
        assert el("#verification").inner_text() != old
        el("#metric").select_option("brier")
        expect(el("#bars")).to_contain_text("0.0084")
        for i in range(6):
            el("#example").select_option(str(i))
            expect(el("#fv-reveal")).to_have_attribute("aria-pressed", "false")
            el("#fv-reveal").click()
            expect(el("#observed")).to_contain_text("Recorded")
        el("#example").select_option("3")
        expect(el("#distance")).to_contain_text("83.8")
        el("#fv-reveal").click()
        expect(el("#observed")).to_contain_text("300 m")
        expect(el("#models")).to_contain_text("216.2 m")
        expect(el("#comparison")).to_contain_text("False alarm")
        for summary in el("summary:visible").all():
            if summary.is_visible() and not summary.evaluate("e => e.parentElement.open"):
                summary.click()
        assert el("html").evaluate("e => e.scrollWidth <= e.clientWidth")
        page.goto(url + "?station=42181099999&issue=2025-01-01T00:00:00Z&h=3")
        expect(el("#distance")).to_contain_text("160.4")
        page.goto(url + "?h=9")
        expect(el("#status")).to_contain_text("no matching")
        assert not errors, errors
        page.close()
    browser.close()
print("Offline Chromium replay passed at 1280, 820, 390 and 320 px.")
