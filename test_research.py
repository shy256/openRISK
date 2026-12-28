"""Check source round-trip, report filters, vector and print-resolution exports."""
import json
from io import BytesIO
from PIL import Image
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
        page.evaluate("""set({title:'Study',method:'lhs',seed:7,n:1000,rows:[
          {id:'X',name:'Input',kind:'uniform',p:[-1,1],out:false},
          {id:'A',name:'Excluded',kind:'expr',expr:'-X',out:false},
          {id:'B',name:'Output',kind:'expr',expr:'2*X',out:true}
        ]})""")
        page.click('.sourceOpen')
        source = dict(reference='A & B <2020>', doi='10.0000/example', year='2020',
                      basis='Table 2', notes='Estimate')
        for key, value in source.items():
            page.fill(f'#sourceFields [name={key}]', value)
        page.click('#sourceSave')
        page.reload()
        page.wait_for_selector('#summary tr', state='attached')
        assert page.evaluate('model.rows[0].source') == source
        page.click('#outputTab')
        page.click('#customReport summary')
        for key in ['A', 'bars', '3', 'sensitivity']:
            page.uncheck(f'#choices input[value="{key}"]')
        page.click('#language')
        assert not page.is_checked('#choices input[value="A"]')
        page.click('#language')

        def get(selector):
            with page.expect_download() as event:
                page.click(selector)
            return event.value.path()

        with ZipFile(get('#archive')) as archive:
            assert json.loads(archive.read('model.json'))['rows'][0]['source'] == source
            assert len(archive.read('results.csv').splitlines()) == 3
            info = json.loads(archive.read('manifest.json'))
            assert info['version'] and info['actualRuns'] == 1000 and info['options']['ids'] == ['B']
            with ZipFile(BytesIO(archive.read('report.docx'))) as doc:
                text = ''.join(ElementTree.fromstring(doc.read('word/document.xml')).itertext())
                assert all(x in text for x in [*source.values(), '方法学说明','模型假设','不确定性说明'])
                assert 'Excluded' not in text and 'P95' not in text
                assert len([x for x in doc.namelist() if x.endswith('.png')]) == 1
        for kind in ['bars','histogram']:
            page.select_option('#pictureKind',kind)
            svg = ElementTree.parse(get('#picture'))
            assert svg.findall('.//{*}rect') and svg.findall('.//{*}text') and not svg.findall('.//{*}image')
        for dpi in [300,600]:
            page.select_option('#resolution',str(dpi))
            with Image.open(get('#picture')) as im:
                assert abs(im.info['dpi'][0]-dpi)<.1 and abs(im.width-482*dpi/72)<1
                im.verify()
        page.evaluate("model.method='mc'; run()")
        page.wait_for_selector('#summary tr')
        page.uncheck('#choices input[value="pearson"]')
        page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
        assert '均值标准误' in page.locator('#printPaper').text_content()
        assert 'Pearson' not in page.locator('#printPaper th').all_text_contents()
        page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        assert not errors, errors
        page.close()
    browser.close()
server.shutdown()
print('Research OK')
