"""Exercise the formula builder over HTTP and in the offline bundle."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
handler = partial(SimpleHTTPRequestHandler, directory=str(root / 'web'))
with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='msedge')
    for width, url in [(1280, f'http://127.0.0.1:{server.server_port}/'),
                       (375, (root / 'MonteCarlo.html').as_uri())]:
        page = browser.new_page(viewport=dict(width=width, height=800))
        page.set_default_timeout(5000)
        page.on('pageerror', lambda e: print(e))
        page.goto(url)
        page.wait_for_selector('#summary tr', state='attached')
        page.evaluate("""set({title:'test',method:'lhs',seed:42,n:100,rows:[
          {id:'A',kind:'fixed',name:'成本',p:[3],out:false},
          ...Array.from({length:90},(_,i)=>({id:'F'+i,kind:'expr',name:'',
            expr:i===89?'A+1':'F'+(i+1)+'+1',out:i===0}))]})""")
        page.click('#formulas')
        field = page.locator('.formula').last
        quick = page.locator('.quick').last
        quick.click()
        assert page.locator('#refs button:disabled').count() == 89
        assert page.eval_on_selector('#builder','d=>d.scrollWidth<=d.clientWidth')
        page.fill('#draft','F0')
        page.click('#applyExpr')
        assert '循环' in page.inner_text('#issue')
        page.keyboard.press('Escape')
        assert field.input_value() == 'A+1'
        quick.click()
        page.fill('#lookup','成本')
        page.eval_on_selector('#draft','d=>d.setSelectionRange(2,3)')
        page.click('#refs button')
        page.eval_on_selector('#draft','d=>d.select()')
        page.locator('#functions').get_by_text('max',exact=True).click()
        page.keyboard.type('4')
        assert page.input_value('#draft') == 'max(A+A, 4)'
        page.click('#applyExpr')
        assert field.input_value() == 'max(A+A, 4)'
        quick.click()
        page.fill('#draft','abs('*171+'A'+')'*171)
        page.click('#applyExpr')
        assert '过长' in page.inner_text('#issue')
        page.fill('#draft','abs('*120+'A'+')'*120)
        page.click('#applyExpr')
        page.click('#run')
        page.wait_for_selector('#summary tr')
        assert page.evaluate('results[0].stats[0]') == 92
        page.close()
    browser.close()
    server.shutdown()
print('Builder OK')
