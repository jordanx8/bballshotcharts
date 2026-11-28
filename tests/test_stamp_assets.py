import shutil
from pathlib import Path

import stamp_assets

ROOT = Path(__file__).resolve().parent.parent


def test_stamps_local_refs_and_imports_only():
    html = ('<link rel="stylesheet" href="styles.css">'
            '<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>'
            '<script type="module" src="js/app.js"></script><a href="insights.html">x</a>')
    out = stamp_assets.stamp_text(html, stamp_assets.HTML_REF, "abc123")
    assert 'href="styles.css?v=abc123"' in out
    assert 'src="js/app.js?v=abc123"' in out
    assert "d3.min.js\"" in out and "d3.min.js?v" not in out   # CDN untouched
    assert 'href="insights.html"' in out                       # page links untouched

    js = 'import { a } from "./data.js";\nimport x from \'../y.js\';\nconst m = await import("./z.js");\nfetch("data/meta.json");'
    out = stamp_assets.stamp_text(js, stamp_assets.JS_IMPORT, "abc123")
    assert 'from "./data.js?v=abc123"' in out
    assert "from '../y.js?v=abc123'" in out
    assert 'import("./z.js?v=abc123")' in out
    assert 'fetch("data/meta.json")' in out


def test_stamps_the_real_site(tmp_path):
    site = tmp_path / "site"
    shutil.copytree(ROOT / "site", site)
    assert stamp_assets.stamp_dir(site, "v1") > 0
    index = (site / "index.html").read_text()
    assert 'src="js/app.js?v=v1"' in index and 'href="styles.css?v=v1"' in index
    app = (site / "js" / "app.js").read_text()
    assert 'from "./data.js?v=v1"' in app
    # Every local module import in every script is stamped.
    for f in (site / "js").glob("*.js"):
        text = f.read_text()
        assert not stamp_assets.JS_IMPORT.search(text.replace("?v=v1", "")) or "?v=v1" in text
        for m in stamp_assets.JS_IMPORT.finditer(text):
            assert m.group(2).endswith(".js")   # matched specifiers are plain .js paths
    # Running it again doesn't double-stamp.
    assert stamp_assets.stamp_dir(site, "v1") == 0
