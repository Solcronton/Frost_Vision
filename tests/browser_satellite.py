"""Optional Chromium check for actual images and offline fonts in a built package."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

url=(Path(__file__).resolve().parents[1]/"site/index.html").as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for v in ({'width':1100,'height':950},{'width':390,'height':844}):
        p=b.new_page(viewport=v,offline=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url)
        expect(p.locator('#dashboard')).to_be_visible()
        for station in ('Delhi','Patna'):
            p.locator('#station').select_option(label=station)
            expect(p.locator('#satellite')).to_be_visible()
            expect(p.locator('#sat-caption')).to_contain_text(station)
            expect(p.locator('#image-bench-rows tr')).to_have_count(3)
            p.wait_for_function("document.querySelector('#sat-image').naturalWidth === 256")
            assert p.locator('#sat-sensor option').count()>=1
            assert p.locator('#sat-date option').count()>=10
        expect(p.locator('#sat-year option')).to_have_count(6)
        p.locator('#sat-year').select_option('2021')
        expect(p.locator('#sat-caption')).to_contain_text('2021-')
        p.locator('#sat-date').select_option(index=5)
        expect(p.locator('#sat-context')).to_contain_text('Different date')
        p.wait_for_function("document.querySelector('#sat-image').naturalWidth === 256")
        assert p.evaluate("""() => {const cards=[...document.querySelectorAll('#cards > .card')];
            return new Set(cards.map(c=>getComputedStyle(c).fontFamily)).size===4 && cards.every(c=>c.scrollWidth<=c.clientWidth);
        }"""), 'Expected four readable, different font stacks'
        assert p.locator('html').evaluate('(el) => el.scrollWidth <= el.clientWidth')
        assert not errors, errors
        p.close()
print('Offline imagery, date controls, benchmark rows and four distinct fonts passed on desktop/mobile.')
