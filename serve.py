from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os
import webbrowser

os.chdir(Path(__file__).resolve().parent / 'web')
with ThreadingHTTPServer(('127.0.0.1', 8765), SimpleHTTPRequestHandler) as server:
    webbrowser.open('http://127.0.0.1:8765/')
    server.serve_forever()
