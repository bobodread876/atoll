#!/usr/bin/env python3
"""Transform `start-cli registry package index` (stdin JSON) into docs/packages.json.

Usage: start-cli ... registry package index | index-to-packages.py <out.json> <registry-url> <umbrel-store>
"""
import hashlib, json, re, sys
from pathlib import Path
from urllib.parse import urljoin

import yaml

def version_key(value):
    """StartOS numeric version, SemVer prerelease, then package revision."""
    match = re.fullmatch(r'(\d+(?:\.\d+)*)(?:-([A-Za-z0-9.-]+))?:(\d+)', value)
    if not match:
        raise ValueError('invalid registry version: ' + value)
    core = tuple(map(int, match[1].split('.')))
    core += (0,) * max(0, 3 - len(core))
    pre = tuple((0, int(part)) if part.isdigit() else (1, part)
                for part in (match[2] or '').split('.'))
    return core, match[2] is None, pre, int(match[3])


raw = sys.stdin.read()
i = raw.find("{")
if i < 0:
    sys.exit("could not read registry index (empty/unsigned?)")
d = json.loads(raw[i:])

cat_names = {k: (v.get("name") or k) for k, v in d.get("categories", {}).items()}
registry_url = sys.argv[2].rstrip("/") + "/"
store = Path(sys.argv[3])
if not (store / "umbrel-app-store.yml").is_file():
    sys.exit("Initialize the Umbrel store with git submodule update --init -- umbrel/atoll-store")
umbrel = {}
for path in sorted(store.glob("atoll-*/umbrel-app.yml")):
    app = yaml.safe_load(path.read_text())
    if app["id"] != path.parent.name:
        sys.exit(f"Umbrel app ID does not match its directory: {path}")
    umbrel[app["id"][len("atoll-"):]] = app

def signed_builds(version):
    """Bind a security check to every signed package offered in the index."""
    builds = {}
    for selector, package in version.get("s9pks", []):
        if not package.get("signatures") or not package.get("commitment") or not selector.get("arch"):
            return {}
        for cpu in selector["arch"]:
            if cpu in builds:
                return {}
            encoded = json.dumps(package["commitment"], sort_keys=True).encode()
            builds[cpu] = hashlib.sha256(encoded).hexdigest()
    return dict(sorted(builds.items()))


pkgs = []
for pid, p in d.get("packages", {}).items():
    versions = p.get("versions", {})
    if not versions:
        continue
    ver = max(versions, key=version_key)
    v = versions[ver]
    short = (v.get("description", {}) or {}).get("short", {}) or {}
    source = v.get("packageRepo") or v.get("upstreamRepo")
    # Previously signed releases retain the repository URL recorded in their manifest.
    if source == "https://github.com/islandbitcoin/kathreftestr-startos":
        source = "https://github.com/bobodread876/kathreftestr-startos"
    pkgs.append({
        "id": pid,
        "name": v.get("title", pid),
        "description": short.get("en_US", ""),
        "version": ver,
        "signedBuilds": signed_builds(v),
        "categories": p.get("categories", []),
        "icon": urljoin(registry_url + "icons/", v["icon"]) if v.get("icon") else None,
        "site": v.get("marketingUrl"),                            # landing page (null -> page falls back to README)
        "source": source,
        "platforms": ["start9"] + (["umbrel"] if pid in umbrel else []),
    })

startos_ids = {package["id"] for package in pkgs}
for pid in sorted(umbrel.keys() - startos_ids):
    app = umbrel[pid]
    pkgs.append({
        "id": pid,
        "name": app["name"],
        "description": app["tagline"],
        "version": str(app["version"]),
        "categories": [app["category"]] if app.get("category") else [],
        "icon": app.get("icon"),
        "site": app.get("website"),
        "source": app.get("repo"),
        "platforms": ["umbrel"],
    })

pkgs.sort(key=lambda x: x["name"].lower())
out = {"categories": cat_names, "packages": pkgs}
with open(sys.argv[1], "w") as f:
    f.write(json.dumps(out, indent=2) + "\n")
print(f"==> wrote {len(pkgs)} packages to {sys.argv[1]}")
