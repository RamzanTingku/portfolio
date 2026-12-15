# Deploying the portfolio

Two places: **local** (your computer) and **live** (GitHub Pages, free). The same files run in both, and there
are no settings or secrets.

| | Local | Live |
|---|---|---|
| Start page | http://localhost:4600/ | https://ramzantingku.github.io/portfolio/ |
| Mobile Application | http://localhost:4600/mobile/ | https://ramzantingku.github.io/portfolio/mobile/ |
| Senior Software Engineer | http://localhost:4600/software-engineer/ | https://ramzantingku.github.io/portfolio/software-engineer/ |

**This repository is public.** Anything you push can be read by anyone, including this file, so never commit
passwords, keys or private client details.

## What to edit

| To change | Edit |
|---|---|
| The list of apps, and your jobs (used by both sites) | `src/data.json` |
| Text and design of the mobile site | `src/mobile.html` |
| Text and design of the software engineer site | `src/software-engineer.html` |
| The start page | `index.html` (edited directly) |
| Videos and their still pictures | `software-engineer/media/` |

Don't edit `mobile/index.html` or `software-engineer/index.html`: the build replaces them.

## Local: see a change before it goes live

You need Python 3 only. From this folder:

```bash
python3 src/build.py
```

```bash
python3 -m http.server 4600 --bind 127.0.0.1
```

Open http://localhost:4600/ and check both sites, also at phone width. `Ctrl+C` stops it.

## Live: publish a change

Every push to `main` goes live by itself, usually within a few minutes.

```bash
python3 src/build.py
```

```bash
git add index.html src mobile software-engineer
```

```bash
git commit -m "Describe the change"
```

```bash
git push
```

Then open the live address and reload. Progress is on GitHub under **Actions → pages build and deployment**.

## Undo a bad change

```bash
git revert --no-edit HEAD
```

```bash
git push
```

This puts the previous version back online and keeps the history.

## How it was set up

Needed again only if you start over: GitHub → the `portfolio` repository → **Settings → Pages** → Source
**Deploy from a branch**, branch `main`, folder `/ (root)`. The empty `.nojekyll` file tells GitHub to serve the
files as they are.

## Your own domain (optional)

1. GitHub → **Settings → Pages → Custom domain**: type the domain, for example `www.your-domain.com`, and save.
2. At your domain provider, add a `CNAME` record for `www` pointing to `ramzantingku.github.io`.
3. When GitHub has checked it, turn on **Enforce HTTPS**. This can take up to a day.
4. Run `git pull`: GitHub may have added a `CNAME` file. Keep it.

## If something is wrong

| What you see | Fix |
|---|---|
| The old version still shows | Wait a few minutes, then reload with `Cmd+Shift+R` |
| Your change never appears | Check you ran `python3 src/build.py` before committing, and that the Actions run is green |
| A page shows 404 | Addresses are case-sensitive, and the file must be committed |
| A video or picture is missing | Check its name in `software-engineer/media/` matches the page exactly. GitHub refuses files over 100 MB |
