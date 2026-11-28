# Start9 Marketplace registry

This directory holds config and scripts for **Island Bitcoin's self-hosted Start9 registry**.

- **Software**: Start9 Marketplace package (`startos-registry-startos`, StartOS v0.4.0)
  — https://github.com/Start9Labs/startos-registry-startos/
- **Host**: running on **Zion**
- **Public URL**: `https://start9.bobodread.com`
- **Live packages**: [Atoll catalog](https://islandbitcoin.github.io/atoll/)

## How the Start9 "store" works

Unlike Umbrel (a git repo of apps), a Start9 store is this **registry server**. You publish
each app's `.s9pk` into it, and users add `start9.bobodread.com` as a marketplace to see and
install every published app.

## Publishing — `publish.sh`

`./registry/publish.sh [package-dir ...]` builds each package, uploads its `.s9pk`s to that
app's GitHub Release, and indexes them into the registry. From the parent repo you can also run
`make publish` (or `make publish-dry` to preview). Both use the active package list
in `registry/publish.sh`. Run `git submodule update --init --recursive` first.
For a single package, pass its directory to the script or set `PACKAGES` on the Make command line.

**Add a new package** (registers `RELEASE_OWNER/<name>-startos` as a submodule under `packages/`;
the GitHub repo must already exist):

```bash
./registry/publish.sh add-package <name> [--push]   # e.g. add-package maple-proxy
```

⚠️ **Must run on the registered-signer machine** (the one whose developer key is registered as a
registry admin/signer **and** is on the registry's LAN). StartOS signs each authenticated request
using the **registry hostname as the Ed25519 signing context**, and the server only accepts
contexts in its `registry-hostname` list — which holds **LAN hostnames**, not the public URL. So:

- `REGISTRY_HOSTNAME` must be one of those LAN names (default `embassy-5004a3db.local`); the
  `--registry-hostname` flag sets the signing context independently of the connection URL.
- The connection still goes over `REGISTRY` (`https://start9.bobodread.com`).
- `gh` must have push access to each target release repository.
- The `.s9pk` passed to `package add` must be byte-identical to the file at `--url`, so the script
  builds once and then uploads+indexes those same files (avoids "merkle root mismatch").

This LAN-context requirement only affects **publishing** — end users browse/install fine over the
public `start9.bobodread.com`.

### Config (env vars, with defaults)

| Var | Default | Purpose |
|-----|---------|---------|
| `REGISTRY` | `https://start9.bobodread.com` | registry connection URL |
| `REGISTRY_HOSTNAME` | `embassy-5004a3db.local` | signing context (must be in `registry-hostname`) |
| `RELEASE_OWNER` | Listed owner for registered packages, `islandbitcoin` for other directories | Override the GitHub owner that hosts release assets |
| `SKIP_BUILD` | _(unset)_ | reuse existing `.s9pk`s instead of `make` |
| `FORCE` | _(unset)_ | re-publish a version already in the registry (remove + re-add) |
| `DRY_RUN` | _(unset)_ | print every command without executing |

> By default, any package whose version is **already in the registry is skipped** (no build,
> no re-upload), so re-running `make publish` only publishes new or version-bumped packages.
> Set `FORCE=1` to remove and re-add an existing version.

Release tags include the StartOS wrapper revision (for example, `v0.2.2_2`). The publisher uses the source commit recorded in the package. Older unsuffixed tags still serve the original archives.

## Marketplace catalog (`packages.json`)

The landing page (`docs/index.html`) renders its app grid from **`docs/packages.json`**, which is
**generated from the live registry** — so the marketplace always matches what's actually published
(name, description, categories, icon, version, platforms, and each package's landing link from its
`marketingUrl`). Don't hand-edit `packages.json`.

```bash
git submodule update --init -- umbrel/atoll-store
# The catalog generator uses Python 3 with PyYAML.
make sync          # regenerate docs/packages.json from the registry (alias: registry/sync-marketplace.sh)
git add docs/packages.json && git commit -m "sync marketplace" && git push   # publish to GitHub Pages
```

Run `make sync` after publishing a new package/version (it has the same LAN-machine + registered-key
requirements as publishing). StartOS cards use live registry metadata. Umbrel-only cards use the pinned store’s
`umbrel-app.yml`, including its version. Apps in both stores display both platform badges.

## Shell helpers (`ibreg` / `CAT`)

`registry/ibreg.sh` defines convenience helpers so you don't retype the registry flags.
Source it once from your shell rc (survives restarts):

```bash
# zsh (macOS default):
echo 'source ~/Documents/Start9/Repos/atoll/registry/ibreg.sh' >> ~/.zshrc
# bash:
echo 'source ~/Documents/Start9/Repos/atoll/registry/ibreg.sh' >> ~/.bashrc
```

Then in any shell:

```bash
ibreg registry package index            # raw start-cli against the registry
CAT list                                # list categories
CAT add-package ai maple-proxy          # tag a package into a category
```

It exports `REG`/`HOST` and defines `ibreg` (start-cli wrapper) + `CAT` (category shortcut),
using the same defaults as `publish.sh`. Must run on a LAN machine with the registered key.

## Notes

- The LAN signing-context workaround (`--registry-hostname embassy-5004a3db.local`) is the
  **accepted, permanent** publishing model — we are *not* adding `start9.bobodread.com` to the
  registry's `registry-hostname` on Zion. Always publish from a registered-signer machine on the
  registry LAN (MacMax).
- `registry-icon.png` / `registry-icon.datauri.txt` here are the registry icon source.

## Verified import recovery (2026-10-22 UTC)

Atoll Recovery beta.5 import failed with a GitHub connection reset while the
registry used its StartTunnel outbound gateway. Temporarily selecting the wired
gateway for this service alone allowed import; its original route was restored.
After upgrading the tunnel server from 0.4.0-alpha.15 to the checksum-verified
official 1.3.1 package, the same import succeeded through StartTunnel. The live
index includes beta.5, and the landing catalog was regenerated from that index.
This isolates the failing path and confirms the upgrade resolved the observed
symptom; it does not identify a specific faulty packet or code change.

The Debian 13 host retained its WireGuard identity, peer keys, subnet, web
certificate, password and non-HTTP forwarding targets. The upstream migration
replaced the old port-80 forward with its built-in HTTP-to-HTTPS redirect, which
was verified. Zion HTTPS and the registry API passed after restart. Protected
rollback state and the reconstructed old package remain root-only on the tunnel
host; the temporary rollback timer was cancelled after verification. The official
stable APT repository now lists installed/candidate version 1.3.1. No reboot or
Zion-wide gateway change occurred.

## Maintained builds staged for import

`imports.json` records the exact signed builds reviewed for Atoll, in upgrade order. Check the upstream registry still serves those builds with `python3 registry/check-imports.py`. This command reads the source registries. The existing marketplace catalog continues to reflect what Atoll actually serves.

For Memos, make the 0.31.0 bridge available before the calendar-versioned release. A server on 0.29.1 must start the bridge successfully so the database migrates. Keep that bridge indexed for servers upgrading later.

For phoenixd, take a StartOS backup of the existing wallet before upgrading directly from 0.8.0:0 to 0.9.2:4. The original Atoll archive fails to initialize on a fresh StartOS 0.4.3 install. The upgrade and restore test used the Community 0.8.0:0 archive with matching daemon and package scripts.

After release approval, the registry operator can use `start-cli registry package promote <id> <version> --from <source-registry> --to <atoll-registry>` for each reviewed row, verify the destination commitments and sync the web catalog. Use the source archive directly to preserve its tested bytes and signatures.
