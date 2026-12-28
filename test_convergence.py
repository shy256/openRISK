"""Check repeated designs, stopping and report consistency."""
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
        page.evaluate("""()=>set({title:'Zero',method:'lhs',n:100000,seed:4294967295,
          rows:[{id:'Z',name:'Zero',kind:'fixed',p:[0],out:true}]})""")
        page.check('#cvEnabled')
        page.fill('#cvRepeats','3')
        page.click('#run')
        page.wait_for_selector('#curves svg')
        assert page.evaluate('[model.n,snapshot.model.n,results[0].samples.length,snapshot.convergence.seeds]') == [100000,10000,10000,[4294967295,0,1]]
        assert page.locator('#curves svg').count()==3
        assert '已提前停止' in page.inner_text('#stability')
        with page.expect_download() as dl:
            page.click('#word')
        with ZipFile(dl.value.path()) as doc:
            text=''.join(ElementTree.fromstring(doc.read('word/document.xml')).itertext())
            assert all(s in text for s in ['已提前停止','10,000','4294967295, 0, 1','0.5 个百分点'])
        page.click('#language')
        page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
        assert 'Stopped early' in page.text_content('#printPaper')
        page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        page.set_viewport_size({'width':375,'height':800})
        assert page.evaluate('document.documentElement.scrollWidth<=375')
        for limit,expected in [(100000,'Stable at cap'),(100,'Insufficient checkpoints')]:
            page.evaluate('limit=>{set({...model,n:limit,convergence:{...model.convergence,auto:false}});run()}',limit)
            page.wait_for_selector('#curves')
            assert expected in page.inner_text('#stability')
            assert page.evaluate('snapshot.model.n')==limit
        for method in ['mc','lhs']:
            page.evaluate("""method=>{
              set({...model,n:10000,method,convergence:{...model.convergence,auto:true,tolerance:1e-10},
                rows:[model.rows[0],{id:'X',name:'Test',kind:'uniform',p:[-1,2],out:true},
                {id:'Y',name:'Hidden',kind:'expr',expr:'X+1',out:false}]});run()
            }""",method)
            page.wait_for_selector('#curves')
            assert page.evaluate("""async()=>{
              const {history,seeds,converged}=snapshot.convergence;
              if(converged||history.length!==3)return false;
              for(const {n,metrics} of history){
                const runs=await Promise.all(seeds.map(seed=>new Promise((resolve,reject)=>{
                  const w=new Worker(typeof workerURL==='undefined'?'worker.js':workerURL);
                  w.onmessage=({data})=>{
                    w.terminate();
                    const s=data.results[1].stats;
                    resolve([s[0],s[3],s[5]])
                  };
                  w.onerror=reject;w.postMessage({...model,n,seed,convergence:null})
                })));
                const m=metrics[1];
                if(!runs[0].every((v,j)=>v===m.values[j]&&
                   Math.min(...runs.map(r=>r[j]))===m.bounds[j][0]&&
                   Math.max(...runs.map(r=>r[j]))===m.bounds[j][1]))return false
              }
              return true
            }""")
            page.check('#showAll')
            page.select_option('#pick','Y')
            assert 'Excluded' in page.inner_text('#stability')
        page.click('#inputTab')
        page.fill('#cvRepeats','1')
        page.click('#run')
        page.wait_for_selector('#status.error')
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
print('Convergence OK')
