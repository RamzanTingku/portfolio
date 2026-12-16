"""Builds the portfolio from src/index.html and the list of apps and jobs: python3 src/build.py"""
import html, json, pathlib
src = pathlib.Path(__file__).parent; root = src.parent
data = json.loads((src / "data.json").read_text())
e = html.escape
def app(a):
    icon = f'<img class="ico" src="{e(a["icon"])}" alt="" loading="lazy" referrerpolicy="no-referrer" data-letter="{e(a["name"][0])}">' if a.get("icon") else f'<span class="ico txt" aria-hidden="true">{e(a["name"][0])}</span>'
    name = f'<a href="{e(a["link"])}">{e(a["name"])}</a>' if a.get("link") else e(a["name"])
    return f'<li>{icon}<div><b>{name}</b><small>{e(a["kind"])}</small></div></li>'
apps = "\n".join(map(app, data["apps"]))
jobs = "\n".join(f'<dt>{e(j["when"])}</dt><dd><b>{e(j["role"])}, {e(j["where"])}</b>{e(j["did"])}</dd>' for j in data["jobs"])
# Add "rallyDemo" to data.json to show Rally's demo button.
demo = data.get("rallyDemo")
rally = f'<div class="links"><a href="{e(demo)}">Open the demo</a></div>' if demo else ""
page = (src / "index.html").read_text().replace("<!--APPS-->", apps).replace("<!--JOBS-->", jobs).replace("<!--RALLY-->", rally)
(root / "index.html").write_text(page)
# The two earlier addresses may be on sent applications: they lead to the new page.
for old in ("mobile", "software-engineer"):
    (root / old).mkdir(exist_ok=True)
    (root / old / "index.html").write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Ramzan Ullah · Portfolio</title><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="https://ramzantingku.github.io/portfolio/"><a href="../">Ramzan Ullah\'s portfolio</a></html>\n')
