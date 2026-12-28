"""Verify sample import, diagnostics, writeback and simulation in Edge."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from io import BytesIO
import numpy as np
from scipy import stats
from openpyxl import Workbook
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
book = Workbook()
sheet = book.create_sheet('Measurements')
sheet.append(['ID', 'Value'])
for i in range(1, 11):
    sheet.append([i, i])
sheet.append([11, '=2+2'])
sheet.append([12, None])
buf = BytesIO()
book.save(buf)
handler = partial(SimpleHTTPRequestHandler, directory=str(root / 'web'))
with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='msedge')
    for width, url in [(1280, f'http://127.0.0.1:{server.server_port}/'),
                       (375, (root / 'MonteCarlo.html').as_uri())]:
        page = browser.new_page(viewport=dict(width=width, height=800))
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector('#summary tr', state='attached')
        page.evaluate("set({title:'fit',method:'lhs',seed:42,n:5000,rows:[{id:'X',kind:'fixed',name:'cost',p:[2],out:true}]})")
        if width == 375:
            page.click('#language')
        page.click('.fitOpen')
        def upload(name, data):
            page.set_input_files('#fitFile', dict(name=name, mimeType='application/octet-stream', buffer=data))
        upload('bad.csv', b'x\n1\n1\n1\n1\n1\n1\n1\n1')
        page.wait_for_selector('#fitCheck')
        assert page.is_disabled('#fitStart')
        upload('bimodal.csv', b'0\n' * 20 + b'1\n' * 20)
        page.wait_for_selector('#fitStart:enabled')
        page.uncheck('#fitHeader')
        assert '40' in page.inner_text('#fitCheck')
        page.click('#fitStart')
        page.wait_for_selector('#fitResult')
        assert page.locator('#fitList tr').count() == 2
        assert '★' not in page.inner_text('#fitList')
        assert all(float(v) == .002 for v in page.locator('#fitList td:last-child').all_inner_texts())
        page.click('#fitClose')
        page.wait_for_selector('#fitDialog', state='detached')
        assert page.evaluate("model.rows[0].kind==='fixed' && model.rows[0].p[0]===2")
        page.click('.fitOpen')
        upload('test.xlsx', buf.getvalue())
        page.select_option('#fitSheet', '1')
        page.select_option('#fitColumn', '1')
        page.click('#fitStart')
        page.wait_for_selector('#fitList tr')
        assert page.locator('#fitList tr').count() == 3
        assert page.locator('#fitList :checked').input_value() == 'uniform'
        assert page.locator('#fitPlots > svg').count() == 2
        assert page.eval_on_selector('#fitDialog', 'd=>d.scrollWidth<=d.clientWidth')
        first = page.inner_text('#fitList')
        upload('test.csv', b'id,"cost, USD"\r\n' + b''.join(f'{i},{i}\r\n'.encode() for i in range(1,11)) + b'11,\r\n12,bad')
        page.select_option('#fitColumn', '1')
        page.click('#fitStart')
        page.wait_for_selector('#fitResult')
        assert page.inner_text('#fitList') == first
        page.check('#fitList [value=lognormal]')
        page.click('#fitApply')
        row = page.evaluate('model.rows[0]')
        assert row['kind'] == 'lognormal'
        x = np.arange(1,11)
        np.testing.assert_allclose(row['p'], [np.log(x).mean(), np.log(x).std()])
        page.click('#run')
        page.wait_for_selector('#summary tr', state='attached')
        assert page.evaluate('results[0].lo>0')
        fits = page.evaluate('fitEngine()([1,2,3,4,5,6,7,8,9,10])')
        for fit in fits:
            a,b = fit['p']
            dist = {'normal':stats.norm(a,b), 'lognormal':stats.lognorm(b,scale=np.exp(a)),
                    'uniform':stats.uniform(a,b-a)}[fit['kind']]
            assert abs(fit['aic']-(4-2*dist.logpdf(x).sum())) < 1e-8
            assert abs(fit['bic']-(2*np.log(len(x))-2*dist.logpdf(x).sum())) < 1e-8
            assert all(lo <= v <= hi for (lo,hi),v in zip(fit['ci'],fit['p']))
            assert abs(fit['ks']-stats.kstest(x,dist.cdf).statistic)<1e-6
            u = stats.uniform(0,11).cdf(x) if fit['kind']=='uniform' else dist.cdf(x)
            ad = -10-np.mean(np.arange(1,21,2)*(np.log(u)+np.log1p(-u[::-1])))
            assert abs(fit['ad']-ad)<1e-5
            assert all(0<fit[key]<=1 for key in ('kp','ap'))
        assert not errors, errors
        page.close()
    browser.close()
    server.shutdown()
print('Fit OK')
