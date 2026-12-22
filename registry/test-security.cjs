// Run with node registry/test-security.cjs. Offline. No third-party packages.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const file = name => fs.readFileSync(path.join(__dirname,"../docs",name),"utf8");
const {packages} = JSON.parse(file("packages.json"));
const checks = JSON.parse(file("security.json"));
const source = file("catalog.js");
const code = source.slice(source.indexOf("  function checkStatus"),source.indexOf("  function securityLabel"));
function status(app, checks, now) {
  return vm.runInNewContext(code+"\ncheckStatus(app,now)[1]",{app,checks,now});
}
const cpu = {x86_64:"a".repeat(64),aarch64:"b".repeat(64)};
const app={id:"test",version:"1:0",signedBuilds:cpu};
const day=Date.UTC(2026,11,22);
const ok = {state:"clear",checked:"2026-12-22",source:"c".repeat(40),version:"1:0",architectures:cpu,
            scans:{...cpu,wrapper:"d".repeat(64),browser:"e".repeat(64)}};
const trial = (row, when=day, a=app) => status(a,{test:row},when);
assert.equal(trial(ok),"clear");
assert.equal(trial(ok,day+2*86400000),"pending");
assert.equal(trial(ok,day-1),"pending");
assert.equal(trial({...ok,state:"affected",cves:["CVE-2026-12345"]},day+1e11),"affected");
assert.equal(trial({...ok,state:"review"},day+1e11),"review");
assert.equal(trial({...ok,state:"affected",version:"1:1"}),"pending");
assert.equal(trial(ok,day,{...app,signedBuilds:{...cpu,x86_64:"d".repeat(64)}}),"pending");
for (const r of [null,{}, {...ok,version:"2:0"},{...ok,scans:{}},{...ok,checked:"2026-02-30"},
                 {...ok,architectures:{x86_64:cpu.x86_64}},{...ok,unresolved:1}]) assert.equal(trial(r),"pending");
for (const [key,r] of Object.entries(checks)) {
  const pkg=packages.find(a=>a.id===key && a.platforms.includes("start9"));
  assert.ok(pkg,key);
  assert.equal(pkg.version,r.version,key);
  assert.deepEqual(pkg.signedBuilds,r.architectures,key);
  const t=Date.parse(r.checked+"T00:00:00Z");
  assert.ok(Number.isFinite(t),key);
  assert.equal(status(pkg,checks,t),r.state,key);
  assert.ok(["clear","review","affected"].includes(r.state));
  if (r.state==="affected") assert.ok(r.cves?.length && r.cves.every(x=>/^CVE-\d{4}-\d{4,}$/.test(x)),key);
}
console.log("PASS catalog records, expiry, missing coverage, new versions, changed commitments and unresolved findings");
