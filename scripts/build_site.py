#!/usr/bin/env python3
"""Builds ./_site : the static site + every APPROVED app (files downloaded from Supabase Storage).
Pending / rejected apps are never copied, so they are never public.
Without SUPABASE_URL / SUPABASE_SERVICE_KEY the committed apps.json (demo catalog) is used as is."""
import json, os, re, shutil, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "_site")
SKIP = {"_site", ".git", ".github", "scripts", "supabase", "templates", "README.md", "node_modules"}
URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")


def req(path, binary=False):
    r = urllib.request.Request(URL + path, headers={"apikey": KEY, "Authorization": "Bearer " + KEY})
    with urllib.request.urlopen(r, timeout=120) as resp:
        data = resp.read()
    return data if binary else json.loads(data)


def safe(name):
    return re.sub(r"[^A-Za-z0-9._-]+", "-", name or "file").strip("-") or "file"


def fetch_file(storage_path, dest):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    q = urllib.parse.quote(storage_path)
    with open(dest, "wb") as f:
        f.write(req("/storage/v1/object/submissions/" + q, binary=True))


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    for name in os.listdir(ROOT):
        if name in SKIP or name.startswith("."):
            if name == ".nojekyll":
                shutil.copy(os.path.join(ROOT, name), OUT)
            continue
        src, dst = os.path.join(ROOT, name), os.path.join(OUT, name)
        shutil.copytree(src, dst) if os.path.isdir(src) else shutil.copy(src, dst)

    if not (URL and KEY):
        print("No Supabase secrets: publishing the committed demo catalog.")
        return

    rows = req("/rest/v1/apps?published=not.is.null&select=id,published&order=id")
    # approved apps only exist in the new catalog: drop the demo apps/ folder
    shutil.rmtree(os.path.join(OUT, "apps"), ignore_errors=True)
    catalog = []
    for row in rows:
        s, aid = row["published"], row["id"]
        base = os.path.join(OUT, "apps", aid)
        entry = {"id": aid, "name": s.get("name"), "tagline": s.get("tagline", ""), "description": s.get("description", ""),
                 "category": s.get("category"), "version": s.get("version"), "developer": s.get("developer"),
                 "requirements": s.get("requirements", ""), "whatsNew": s.get("whatsNew", ""), "updated": s.get("updated"),
                 "fileName": s.get("fileName"), "size": s.get("size"), "icon": None, "file": None, "screenshots": []}
        try:
            if s.get("externalUrl"):
                entry["file"] = s["externalUrl"]
            elif s.get("filePath"):
                fname = safe(s.get("fileName") or os.path.basename(s["filePath"]))
                fetch_file(s["filePath"], os.path.join(base, fname))
                entry["file"], entry["fileName"] = "apps/%s/%s" % (aid, fname), fname
            if s.get("iconPath"):
                ext = os.path.splitext(s["iconPath"])[1] or ".png"
                fetch_file(s["iconPath"], os.path.join(base, "icon" + ext))
                entry["icon"] = "apps/%s/icon%s" % (aid, ext)
            for i, p in enumerate(s.get("screenshotPaths") or []):
                ext = os.path.splitext(p)[1] or ".png"
                fetch_file(p, os.path.join(base, "shot-%d%s" % (i + 1, ext)))
                entry["screenshots"].append("apps/%s/shot-%d%s" % (aid, i + 1, ext))
        except Exception as e:  # one broken app must not break the whole deploy
            print("Skipping %s: %s" % (aid, e), file=sys.stderr)
            continue
        catalog.append(entry)
        print("Published", aid, s.get("version"))
    with open(os.path.join(OUT, "apps.json"), "w", encoding="utf-8") as f:
        json.dump({"apps": catalog}, f, indent=2, ensure_ascii=False)
    print("%d approved app(s) in the catalog." % len(catalog))


if __name__ == "__main__":
    main()
