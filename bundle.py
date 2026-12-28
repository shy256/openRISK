"""Package the static app so it also opens from file:// without a server."""
import json
from base64 import b64encode
from pathlib import Path
root=Path(__file__).resolve().parent
def read(name):
    return (root/'web'/name).read_text(encoding='utf-8')

REPORT_SCRIPTS = ('umd/index.js','i18n.js','panel.js','docx.js','report.js')

def inline_script(name, source=None):
    script=read(name) if source is None else source
    if name=='umd/index.js':
        script='/*'+read('LICENSE')+'*/\n'+script
    return '<script>'+script.replace('</script','<\\/script')+'</script>'

def build():
    wasm=b64encode((root/'web/engine.wasm').read_bytes()).decode()
    worker=read('worker.js').replace("importScripts('formula.js');",read('formula.js')).replace("importScripts('sensitivity.js');",read('sensitivity.js')).replace("await (await fetch('engine.wasm')).arrayBuffer()",f"Uint8Array.from(atob('{wasm}'),c=>c.charCodeAt(0))")
    app=read('app.js').replace("await (await fetch('example.json')).json()",read('example.json').strip())
    app=app.replace("new Worker('worker.js')","new Worker(workerURL)")
    app="const workerURL=URL.createObjectURL(new Blob(["+json.dumps(worker)+"],{type:'text/javascript'}));\n"+app
    page=read('index.html').replace('<html', '<!--\n'+(root/'LICENSE').read_text(encoding='utf-8')+'-->\n<html',1)
    for name in (*REPORT_SCRIPTS,'convergence.js','formula.js','builder.js','interval.js','fit.js','fit-data.js','fit-ui.js','research.js','app.js','library.js'):
        page=page.replace(f'<script src="{name}"></script>',inline_script(name,app if name=='app.js' else None))
    (root/'MonteCarlo.html').write_bytes(page.encode('utf-8'))

if __name__=='__main__':
    build()
