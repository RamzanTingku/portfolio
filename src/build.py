"""Builds the portfolio from src/index.html and the list of apps and jobs: python3 src/build.py"""
import html, json, pathlib
src = pathlib.Path(__file__).parent; root = src.parent
data = json.loads((src / "data.json").read_text())
e = html.escape
def app(a):
    icon = f'<img class="ico" src="{e(a["icon"])}" alt="" loading="lazy" referrerpolicy="no-referrer" data-letter="{e(a["name"][0])}">' if a.get("icon") else f'<span class="ico txt" aria-hidden="true">{e(a["name"][0])}</span>'
    n = e(a["name"])
    links = "".join(f'<a href="{e(a[k])}" aria-label="{n} on {store}">{store}</a>' for k, store in (("link", "Google Play"), ("ios", "App Store")) if a.get(k))
    return f'<li>{icon}<div><b>{n}</b><small>{e(a["kind"])} · {e(a["tech"])}</small><p>{e(a["did"])}</p><div class="stores">{links}</div></div></li>'
def job(j):
    points = "".join(f"<li>{e(p)}</li>" for p in j["points"])
    return f'<article class="job"><p>{e(j["when"])}</p><div><h3>{e(j["role"])}<span>{e(j["where"])}</span></h3><ul>{points}</ul></div></article>'
def web(w):
    return f'<div><h3>{e(w["name"])}</h3><p>{e(w["did"])}</p><p class="with">{e(w["tech"])}</p><a href="{e(w["link"])}">{e(w["link"].removeprefix("https://").rstrip("/"))}</a></div>'
page = (src / "index.html").read_text()
for mark, make, items in (("APPS", app, data["apps"]), ("JOBS", job, data["jobs"]), ("WEB", web, data["web"]),
                          ("SKILLS", lambda s: f"<div><h3>{e(s[0])}</h3><p>{e(s[1])}</p></div>", data["skills"])):
    page = page.replace(f"<!--{mark}-->", "\n".join(map(make, items)))
(root / "index.html").write_text(page)
# The two earlier addresses may be on sent applications: they lead to the new page.
for old in ("mobile", "software-engineer"):
    (root / old).mkdir(exist_ok=True)
    (root / old / "index.html").write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Ramzan Ullah · Portfolio</title><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="https://ramzantingku.github.io/portfolio/"><a href="../">Ramzan Ullah\'s portfolio</a></html>\n')
