"""The engines on their own, in headless Chrome, without Docker or Anvil.

    python tools/bench/bench.py <steps.json> <outdir> [query]
      steps  the steps of tools/live/drive.mjs (wait, eval, waitFor, shot); every run starts on a page with the app's own head tags
             and one empty <div id="host">: mount what you test there (TC.mountStage, TC.play, TC.pathMap, TC.garden ...)
      query  put after the address (read it with location.search)
    env WINDOW="1280,800", MOBILE="390,844", HWGPU=1 as for drive.mjs; BENCH_SECS = the longest it may take (default 60)
It tests the engines, not the Anvil pages around them: those need tools/ui_test.py (Docker)."""
import functools
import http.server
import os
import pathlib
import re
import subprocess
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parents[2]
head = (ROOT / "anvil.yaml").read_text(encoding="utf-8")
tags = [t for t in re.findall(r'<(?:script|link)[^>]*_/theme/[^>]*>(?:</script>)?', head) if "icon" not in t or "icons.css" in t]
fonts = re.findall(r'<link[^>]*fonts.googleapis[^>]*>', head)
PAGE = ("<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
        "<style>html,body{margin:0}[hidden]{display:none!important}</style>%s<body><div class='ui' id=host style='min-height:100vh'></div></body></html>" % "\n".join(fonts + tags))


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def translate_path(self, path):
        path = path.split("?")[0]
        return str(ROOT / "theme" / "assets" / path[9:]) if path.startswith("/_/theme/") else str(ROOT / "nothing")

    def do_GET(self):
        if self.path.split("?")[0] != "/":
            return super().do_GET()
        b = PAGE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H))
threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    subprocess.run(["node", str(ROOT / "tools" / "live" / "drive.mjs"), "http://127.0.0.1:%d/%s" % (srv.server_port, sys.argv[3] if len(sys.argv) > 3 else ""), sys.argv[1], sys.argv[2]],
                   check=False, timeout=int(os.environ.get("BENCH_SECS", "60")), env=dict(os.environ, FAILFAST="1"))
finally:
    srv.shutdown()
