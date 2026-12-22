# StartOS security labels

Atoll targets zero known CVEs across all severity levels. A label reports the last review of a specific StartOS package. It never certifies that software is risk free.

* **Check pending** means coverage is incomplete. **Recheck due** means that a clean check needs renewal.
* **Under review** means an advisory or other finding needs investigation. An upstream version match alone cannot establish impact.
* **Known CVE** means Atoll confirmed an affected component. Keep the advisory visible while remediation is in progress.
* **No known CVEs** requires a current check of all offered builds. The label expires at midnight UTC after the following calendar day. Review and affected flags persist for the listed version.

## Updating the catalog

Generate the catalog from the signed marketplace index. Each entry in signedBuilds hashes the sorted JSON representation of its architecture's signed commitment with SHA-256. Verify signatures and match each downloaded package against that commitment before scanning. The hash alone cannot verify the signature.

Record each reviewed package in docs/security.json by ID with the exact version, source commit, architectures from signedBuilds, UTC check date and state. Use review for unresolved findings, optionally with an advisory ID. Use affected with a cves array for confirmed CVEs. Omit a record when no assessment is available. Never remove an active warning because of a failed scan.

Use clear only after independent review of the version and complete inventories. The scans object contains SHA-256 digests of the final report for each architecture, the wrapper dependencies and the browser dependency inventory. Keep the underlying reports with the release evidence. Rescan every artifact after changes. Incomplete scans, unresolved advisories or affected components block new releases.

Run node registry/test-security.cjs before merging the catalog refresh. This checks the links between records and builds. The release process verifies the actual packages and evidence.

## Platform boundaries

The StartOS release gate requires zero known CVEs. The signed evidence applies to StartOS only. Every other platform is marked pending until its own immutable image and review evidence can be verified. Never copy a result across platforms, even for the same app version.
