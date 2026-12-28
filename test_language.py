"""Exercise language switching over HTTP and in the offline build."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from zipfile import ZipFile
import re
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'web')))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    for url in [f'http://127.0.0.1:{server.server_port}/',(root/'MonteCarlo.html').as_uri()]:
        page=browser.new_page()
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector('#summary tr',state='attached')
        page.click('#outputTab')
        page.select_option('#metric','pearson')
        page.select_option('#pick','Profit')
        before=page.evaluate('JSON.stringify(snapshot)')
        page.click('#language')
        assert page.input_value('#metric')=='pearson' and page.input_value('#pick')=='Profit'
        assert before==page.evaluate('JSON.stringify(snapshot)')
        assert page.title()=='openRISK'
        def check_english():
            text=page.inner_text('body').replace('中文','')
            assert not re.search('[一-龥]',text),text
        check_english()
        with page.expect_download() as dl:
            page.click('#word')
        with ZipFile(dl.value.path()) as doc:
            xml=doc.read('word/document.xml').decode().replace('宋体','')
            assert 'Monte Carlo Simulation Report' in xml
            assert not re.search('[一-龥]',xml),re.findall('[一-龥]+',xml)[:20]
        with page.expect_download() as csv:
            page.click('#export')
        assert 'Event profit' in csv.value.path().read_text(encoding='utf-8-sig')
        page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
        assert 'Monte Carlo Simulation Report' in page.text_content('#printPaper')
        page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        page.click('#inputTab')
        check_english()
        page.set_viewport_size({'width':375,'height':812})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        name=page.locator('.row:not(.head) > input:nth-child(2)').first
        name.fill('Custom field')
        page.click('#language')
        assert name.input_value()=='Custom field'
        page.click('#language')
        page.fill('#n','2')
        page.click('#run')
        page.wait_for_selector('#status.error')
        assert 'integer' in page.inner_text('#status')
        page.click('#language')
        assert '整数' in page.inner_text('#status')
        page.click('#language')
        page.reload()
        page.wait_for_selector('#status.error')
        assert page.title()=='openRISK'
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
print('Language OK')
