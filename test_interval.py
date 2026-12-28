"""Check closed intervals, Edge controls and exported Word text in both builds."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from zipfile import ZipFile
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root/'web')))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    for url in [f'http://127.0.0.1:{server.server_port}/', (root/'MonteCarlo.html').as_uri()]:
        page = browser.new_page()
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector('#summary tr', state='attached')
        assert page.evaluate("""()=>{
          const r={samples:new Float64Array([-1,0,0,2,5]),bins:[1,3,1]};
          initInterval(r);setIntervalBounds(r,[0,0]);
          return [r.interval.counts,r.interval.inside]
        }""") == [[1,2,2],[0,2,0]]
        page.click('#outputTab')
        page.select_option('#pick','Profit')
        fields = page.locator('#interval input')
        state = "results.find(r=>r.id==='Profit').interval"
        for p in [95,99,90]:
            page.click(f'#interval button:has-text("{p}%")')
            assert page.evaluate(state+'.counts[1]') == 300*p
        for i in [0,1]:
            grip = page.locator('.boundary circle').nth(i)
            grip.scroll_into_view_if_needed()
            box = grip.bounding_box()
            x,y = box['x']+box['width']/2,box['y']+box['height']/2
            before = fields.nth(i).input_value()
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+(1-2*i)*30,y,steps=4)
            page.mouse.up()
            assert fields.nth(i).input_value()!=before
        for i,value in [(2,'0'),(3,'100')]:
            fields.nth(i).fill(value)
        assert page.evaluate(state+'.counts') == [0,30000,0]
        fields.nth(2).fill('101')
        assert page.is_disabled('#word')
        fields.nth(2).fill('50')
        assert page.evaluate(state+'.bounds[0]===results.find(r=>r.id==="Profit").stats[2]')
        fields.nth(0).fill('0')
        fields.nth(1).fill('50000')
        actual = page.evaluate("""()=>{
          const y=results.find(r=>r.id==='Profit').samples;
          return [y.filter(v=>v<0).length,y.filter(v=>v>=0&&v<=50000).length,y.filter(v=>v>50000).length]
        }""")
        assert page.evaluate(state+'.counts') == actual
        assert page.evaluate(state+'.inside.reduce((a,b)=>a+b)')==actual[1]
        page.select_option('#pick',index=0)
        page.select_option('#pick','Profit')
        assert fields.nth(1).input_value()=='50000'
        probs = page.locator('.probabilities b').all_text_contents()
        with page.expect_download() as dl:
            page.click('#word')
        with ZipFile(dl.value.path()) as doc:
            text = ''.join(ElementTree.fromstring(doc.read('word/document.xml')).itertext())
            part = text.split('选定闭区间 [0, 50000]')[1][:100]
            assert all(p in part for p in probs),part
        page.set_viewport_size({'width':375,'height':800})
        assert page.evaluate('document.documentElement.scrollWidth<=375')
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
print('Interval OK')
