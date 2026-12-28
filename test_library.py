"""Check independent local snapshots in both browser entry points."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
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
        page.on('dialog', lambda d: d.accept(name) if d.type == 'prompt' else d.accept())
        page.goto(url)
        page.wait_for_selector('#summary tr', state='attached')
        click = page.click
        for name, seed, button in [('A', '11', 'Model'), ('low', '22', 'Instance'),
                                   ('high', '33', 'Instance'), ('A', '44', 'Model'), ('B', '55', 'Model')]:
            page.fill('#seed', seed)
            click('#library')
            click('#store'+button)
            assert page.inner_text('#vaultMessage') == '已保存'
            click('#closeVault')
        page.reload()
        page.wait_for_selector('#summary tr', state='attached')
        click('#language')
        for version, seed in [('low','22'), ('high','33'), ('','44')]:
            click('#library')
            page.select_option('#localModels','A')
            page.select_option('#localVersions',version)
            click('#openLocal')
            assert page.input_value('#seed') == seed
            page.wait_for_function('snapshot && snapshot.model.seed === '+seed)
        click('#library')
        page.select_option('#localVersions','low')
        click('#removeLocal')
        assert page.locator('#localVersions option').count() == 2
        click('#removeLocal')
        assert page.input_value('#localModels') == 'B'
        page.evaluate("() => {Storage.prototype.setItem=()=>{throw Error('quota')}}")
        name = 'C'
        click('#storeModel')
        assert 'unavailable' in page.inner_text('#vaultMessage')
        assert page.locator('#localModels option').count() == 1
        assert not errors, errors
        page.close()
    browser.close()
server.shutdown()
print('Library OK')
