#!/usr/bin/env python3
"""Add a version query to the site's own scripts and stylesheets.

GitHub Pages caches files for 10 minutes. Right after a deploy a browser can
mix a new page with an old cached script, which breaks the page. Stamping every
local reference with the commit (`js/app.js?v=<sha>`), including ES module
imports, makes each deploy's page load its own matching set of files.

Usage: python3 scripts/stamp_assets.py <site dir> <version>
"""

import re
import sys
from pathlib import Path

# <script src="js/x.js"> and <link href="styles.css"> pointing at local files.
HTML_REF = re.compile(r'''((?:src|href)=")((?!https?:|//|data:|#)[^"?#]+\.(?:js|css))(")''')
# import ... from "./x.js" and import("./x.js")
JS_IMPORT = re.compile(r'''((?:from\s+|import\s*\(\s*)["'])(\.{1,2}/[^"'?#]+\.js)(["'])''')


def stamp_text(text: str, pattern: re.Pattern, version: str) -> str:
    return pattern.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={version}{m.group(3)}", text)


def stamp_dir(site: Path, version: str) -> int:
    changed = 0
    for path in sorted(site.rglob("*")):
        if path.suffix == ".html":
            pattern = HTML_REF
        elif path.suffix == ".js":
            pattern = JS_IMPORT
        else:
            continue
        text = path.read_text()
        new = stamp_text(text, pattern, version)
        if new != text:
            path.write_text(new)
            changed += 1
    return changed


def main(argv):
    if len(argv) != 3 or not re.fullmatch(r"[0-9A-Za-z._-]+", argv[2]):
        print(__doc__, file=sys.stderr)
        return 2
    n = stamp_dir(Path(argv[1]), argv[2])
    print(f"stamped {n} files with v={argv[2]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
