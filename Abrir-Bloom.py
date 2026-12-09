"""Sirve solo Bloom Workspace en el bucle local. No requiere instalar paquetes."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
import webbrowser

HOST, PORT = "127.0.0.1", 8876
ORIGIN = f"http://{HOST}:{PORT}"
WORKSPACE = Path(__file__).resolve().parent / "dist" / "Bloom-Workspace.html"


class WorkspaceHandler(BaseHTTPRequestHandler):
    def send_workspace(self, body):
        if self.headers.get("Host") != f"{HOST}:{PORT}" or self.path != "/":
            self.send_error(404)
            return
        if not WORKSPACE.is_file():
            self.send_error(404, "Falta dist/Bloom-Workspace.html")
            return
        data = WORKSPACE.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        if body:
            self.wfile.write(data)

    def do_GET(self):
        self.send_workspace(True)

    def do_HEAD(self):
        self.send_workspace(False)


if __name__ == "__main__":
    try:
        with ThreadingHTTPServer((HOST, PORT), WorkspaceHandler) as server:
            print(f"Bloom Workspace en {ORIGIN}. Pulsa Ctrl+C para cerrar.", flush=True)
            Timer(0.35, lambda: webbrowser.open(ORIGIN)).start()
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError as error:
        raise SystemExit(f"No se pudo abrir {ORIGIN}. Comprueba que otra aplicación no esté usando el puerto. {error}")
