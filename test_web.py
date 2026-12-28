import sys, threading, os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

os.chdir(Path(__file__).resolve().parent/'web')
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge',headless=True)
    page=b.new_page(viewport={'width':1440,'height':920})
    page.on('pageerror',lambda e:print('ERROR',e))
    page.on('dialog',lambda d:d.accept())
    page.goto(Path('../MonteCarlo.html').resolve().as_uri() if '--offline' in sys.argv else f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_function("document.querySelector('#status').className==='error'||document.querySelector('#summary tr')!==null")
    assert page.is_visible('#editor') and not page.is_visible('#report')
    page.click('#inputTab')
    page.keyboard.press('ArrowRight')
    assert page.is_visible('#report') and not page.is_visible('#editor')
    print(page.locator('#status').inner_text(),page.locator('#summary').inner_text())
    assert page.locator('#summary tr').count()==7
    page.click('#demo')
    page.wait_for_selector('#summary tr')
    stats=page.evaluate('Object.fromEntries(results.map(r=>[r.id,r.stats]))')
    assert stats['Sold'][3] <= 2000 and 0 < stats['Profit'][5] < 1
    assert stats['Loss'][0] > 0 and stats['Loss'][5] == 0
    data=page.evaluate('results.map(x=>x.stats)')
    with page.expect_download() as download:
        page.click('#save')
    with page.expect_download() as csv:
        page.click('#export')
    assert 'Profit' in csv.value.path().read_text(encoding='utf8')
    page.click('#blank')
    page.set_input_files('#file',download.value.path())
    page.wait_for_selector('#summary tr')
    assert data==page.evaluate('results.map(x=>x.stats)')
    page.click('#blank')
    page.click('#add')
    page.select_option('.row select','fixed')
    page.fill('.row input[type=number]','3')
    page.click('#formulas')
    page.click('#add')
    page.fill('.formula','where(X1>1, X1^2 + 2*X1, 0)')
    page.click('#run')
    page.wait_for_selector('#summary tr')
    assert page.evaluate('results[0].stats[0]')==15
    page.click('#inputTab')
    assert page.input_value('.formula').startswith('where')
    page.fill('.formula','X2+1')
    page.click('#outputTab')
    assert page.is_visible('#empty') and page.is_disabled('#export')
    page.click('#back')
    page.click('#run')
    page.wait_for_selector('#status.error')
    assert '循环' in page.inner_text('#status')
    page.evaluate('''set({title:'test',n:50000,seed:91,method:'mc',rows:['uniform','normal','tri'].map((kind,i)=>({id:'V'+i,name:kind,kind,out:true,p:[[0,1],[10,2],[0,1,2]][i]}))});run()''')
    page.wait_for_selector('#summary tr')
    stats=page.evaluate('results.map(x=>x.stats)')
    print(stats)
    for x,m in zip(stats,[.5,10,1]): assert abs(x[0]-m)<.04
    assert abs(stats[1][4]-2)<.05
    print('Web OK')
    b.close()
server.shutdown()
