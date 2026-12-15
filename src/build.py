"""Builds both portfolios from the shared list of apps and jobs: python3 src/build.py"""
import html, json, pathlib
src = pathlib.Path(__file__).parent; root = src.parent
data = json.loads((src / "data.json").read_text())
e = html.escape
def app(a):
    icon = f'<img class="ico" src="{e(a["icon"])}" alt="" loading="lazy">' if a.get("icon") else f'<span class="ico txt" aria-hidden="true">{e(a["name"][0])}</span>'
    link = f'<a href="{e(a["link"])}">View on Google Play</a>' if a.get("link") else ""
    return f'<li data-name="{e(a["name"])}">{icon}<div><h3>{e(a["name"])}</h3><small>{e(a["kind"])}</small><p>{e(a["did"])}</p>{link}</div></li>'
apps = "\n".join(map(app, data["apps"]))
jobs = "\n".join(f'<dt>{e(j["when"])}</dt><dd><b>{e(j["role"])}, {e(j["where"])}</b>{e(j["did"])}</dd>' for j in data["jobs"])
for name in ("mobile", "software-engineer"):
    page = (src / f"{name}.html").read_text().replace("<!--APPS-->", apps).replace("<!--JOBS-->", jobs)
    (root / name / "index.html").write_text(page)
