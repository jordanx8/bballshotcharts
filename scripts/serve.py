#!/usr/bin/env python3
"""Serve the site locally with data/ mounted at /data/, matching the Pages layout."""

import argparse
import functools
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
DATA = ROOT / "data"


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean.startswith("/data/"):
            rel = clean[len("/data/"):]
            target = (DATA / rel).resolve()
            if DATA.resolve() in target.parents or target == DATA.resolve():
                return str(target)
            return str(DATA / "__forbidden__")
        return super().translate_path(path)

    def end_headers(self):
        # Make the browser re-check every file (a cheap 304 when unchanged), so a
        # reload after editing never mixes new HTML with a stale cached CSS/JS.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8000)
    args = ap.parse_args()
    handler = functools.partial(Handler, directory=str(SITE))
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as httpd:
        print(f"serving http://localhost:{args.port}  (site/ + data/)")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
