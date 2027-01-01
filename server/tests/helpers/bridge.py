"""A fake Electron bridge (loopback HTTP server speaking the bridge contract) and a good PDF answer."""

import base64
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from deltadeck.desktop import BridgeClient

TOKEN = "t" * 43
FAKE_PDF = b"%PDF-1.7\n% fake\n%%EOF\n"


class FakeBridge:
    """Loopback HTTP server speaking the bridge contract; `answer(path, body) -> (status, obj)`."""

    def __init__(self, answer=None, token=TOKEN):
        self.token = token
        self.answer = answer or (lambda path, body: (200, {"path": None}))
        self.requests: list[dict] = []
        bridge = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, status, obj):
                data = json.dumps(obj).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                self._send(405, {"detail": "method"})

            def do_POST(self):
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}")
                bridge.requests.append({"path": self.path, "headers": dict(self.headers), "body": body})
                if self.headers.get("Host") != f"127.0.0.1:{bridge.port}":
                    return self._send(401, {"detail": "host"})
                if self.headers.get("Authorization") != f"Bearer {bridge.token}":
                    return self._send(401, {"detail": "unauthorized"})
                status, obj = bridge.answer(self.path, body)
                self._send(status, obj)

        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.httpd.daemon_threads = True
        self.port = self.httpd.server_address[1]
        self.url = f"http://127.0.0.1:{self.port}"
        self._t = threading.Thread(target=self.httpd.serve_forever, daemon=True)

    def __enter__(self):
        self._t.start()
        return self

    def __exit__(self, *exc):
        self.httpd.shutdown()
        self.httpd.server_close()

    def client(self, token=TOKEN):
        return BridgeClient(self.url, token)


def ok_pdf(p, b, **errors):
    return 200, {"pdf_base64": base64.b64encode(FAKE_PDF).decode(), "title": "My Doc",
                 "errors": {"mermaid": 1, "images": 0, "orientation": "landscape", **errors}}
