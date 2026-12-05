"""Build public/library/index.html (served at /library) from content-library-prototype.html.

content-library-prototype.html is the source of truth. It has no <html>/<head>/<body> tags
because the claude.ai artifact host adds them. This script wraps it so it runs in any browser.

Usage:  python content-library/build.py
"""
from pathlib import Path

here = Path(__file__).parent
src = (here / "content-library-prototype.html").read_text(encoding="utf-8")

split = src.index("</style>") + len("</style>")
head, body = src[:split], src[split:].lstrip("\n")

page = (
    "<!doctype html>\n<html lang=\"en\">\n<head>\n"
    "<meta charset=\"utf-8\">\n"
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n"
    f"{head}\n</head>\n<body>\n{body}</body>\n</html>\n"
)
out = here.parent / "public" / "library" / "index.html"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding="utf-8")
print(f"Wrote {out.relative_to(here.parent)}")
