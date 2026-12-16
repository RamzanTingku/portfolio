"""Builds the portfolio from src/index.html and the list of apps and jobs: python3 src/build.py"""
import html, json, pathlib
src = pathlib.Path(__file__).parent; root = src.parent
data = json.loads((src / "data.json").read_text())
e = html.escape
items = data["apps"] + data["web"]
def icon(a):
    if a.get("icon"): return f'<img class="ico" src="{e(a["icon"])}" alt="" referrerpolicy="no-referrer" data-name="{e(a["name"])}">'
    return f'<span class="ico" style="background:{a.get("colour", "#1f8f7a")}" aria-hidden="true">{e(a["name"][0])}</span>'
def phone(a): return f'<button type="button" class="app" data-n="{items.index(a)}">{icon(a)}<span>{e(a["name"].split(" with ")[0])}</span></button>'
def work(a):
    n = e(a["name"])
    if "icon" in a or "ios" in a: links = (("link", "Google Play"), ("ios", "App Store"))
    else: links = (("link", "Open the website"),)
    go = "".join(f'<a href="{e(a[k])}" aria-label="{n}: {t}">{t}</a>' for k, t in links if a.get(k))
    return f'<li>{icon(a)}<div><h3>{n}</h3><small>{e(a["kind"])}</small></div><div class="go">{go}</div></li>'
def job(j):
    first = " open" if j is data["jobs"][0] else ""
    return f'<details name="job"{first}><summary><time>{e(j["when"])}</time><h3>{e(j["role"])}<span>{e(j["where"])}</span></h3></summary><ul>' + "".join(f"<li>{e(p)}</li>" for p in j["points"]) + "</ul></details>"
def skill(s): return f"<div><h3>{e(s[0])}</h3><p>{e(s[1])}</p></div>"
page = (src / "index.html").read_text()
for mark, make, rows in (("PHONE", phone, data["apps"]), ("DOCK", phone, data["web"]), ("WORK", work, items), ("JOBS", job, data["jobs"]), ("SKILLS", skill, data["skills"])):
    page = page.replace(f"<!--{mark}-->", "\n".join(map(make, rows)))
page = page.replace("<!--NAPPS-->", str(len(data["apps"]))).replace("<!--NWEB-->", str(len(data["web"])))
page = page.replace("<!--DATA-->", json.dumps(items, ensure_ascii=False).replace("<", "\\u003c"))
(root / "index.html").write_text(page)
# The two earlier addresses may be on sent applications: they lead to the new page.
for old in ("mobile", "software-engineer"):
    (root / old).mkdir(exist_ok=True)
    (root / old / "index.html").write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Ramzan Ullah · Portfolio</title><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="https://ramzantingku.github.io/portfolio/"><a href="../">Ramzan Ullah\'s portfolio</a></html>\n')
