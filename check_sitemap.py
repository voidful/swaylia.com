"""Run python3 check_sitemap.py after generating a local copy of the site.

Check Swaylia's page URLs and reciprocal locale links without opening a browser.
Fix broken routes in the upstream website generator before republishing.
"""

from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET


def page_path(url):
    parsed = urlsplit(url)
    if (parsed.scheme, parsed.netloc) != ("https", "swaylia.com") or parsed.query or parsed.fragment:
        raise ValueError(f"Unexpected page URL {url}")
    path = unquote(parsed.path).removeprefix("/")
    if path.startswith("/") or ".." in path.split("/") or "\\" in path:
        raise ValueError(f"Unexpected page path {url}")
    return path + "index.html" if not path or path.endswith("/") else path


def audit(sitemap, exists):
    pages = {}
    for node in sitemap.findall("{*}url"):
        url = (node.findtext("{*}loc") or "").strip()
        if url in pages:
            raise ValueError(f"Duplicate URL {url}")
        if not exists(page_path(url)):
            raise ValueError(f"Missing local page for {url}")
        languages = pages[url] = {}
        for alt in node.findall("{*}link"):
            if alt.get("rel") != "alternate":
                continue
            lang = alt.get("hreflang", "").strip().lower()
            if not lang or lang in languages:
                raise ValueError(f"Missing or duplicate locale at {url}: {lang}")
            languages[lang] = alt.get("href", "")
    for route in ("/", "/support/", "/privacy/"):
        if "https://swaylia.com" + route not in pages:
            raise ValueError(f"Missing sitemap entry for {route}")
    reverse = {url: set(labels.values()) for url, labels in pages.items()}
    for url, labels in pages.items():
        if labels and url not in reverse[url]:
            raise ValueError(f"Missing self reference at {url}")
        for lang, other in labels.items():
            if other not in pages or url not in reverse[other]:
                raise ValueError(f"Missing reciprocal locale link for {lang}: {url} -> {other}")
    return len(pages), sum(map(len, pages.values()))


if __name__ == "__main__":
    base = Path(__file__).resolve().parent
    try:
        sitemap = ET.parse(base / "sitemap.xml").getroot()
        pages, links = audit(sitemap, lambda name: (base / name).is_file())
    except (ValueError, OSError, ET.ParseError) as error:
        raise SystemExit(str(error))
    print(f"Checked {pages} local pages and {links} alternate links")
