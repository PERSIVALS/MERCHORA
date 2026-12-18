"""Start the local MERCHORA site or reuse a running instance."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
import os
import webbrowser

ROOT = Path(__file__).resolve().parent
ADDRESS = ("127.0.0.1", 4183)
SITE = "http://%s:%s/" % ADDRESS
PAGE = SITE + "try-on.html"


class LocalServer(ThreadingHTTPServer):
    # Windows otherwise permits two listeners on the same address.
    allow_reuse_address = False
    allow_reuse_port = False


class SiteHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".wasm": "application/wasm"}


def main():
    os.chdir(ROOT)
    try:
        server = LocalServer(ADDRESS, SiteHandler)
    except OSError as error:
        # Only reuse this port if it serves our project.
        try:
            with urlopen(PAGE, timeout=2) as response:
                if response.read(65536) != (ROOT / "try-on.html").read_bytes():
                    raise ValueError("Different website")
        except (OSError, ValueError):
            raise SystemExit("Port 4183 tidak tersedia. Tutup server lain lalu coba lagi.") from error
        webbrowser.open(PAGE)
        return
    with server:
        print("MERCHORA", PAGE, flush=True)
        print("Biarkan jendela ini terbuka. Tekan Ctrl+C untuk berhenti.", flush=True)
        webbrowser.open(PAGE)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
