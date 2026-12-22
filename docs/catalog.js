(() => {
  const $ = id => document.getElementById(id);
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  const platformName = p => ({start9:"StartOS",umbrel:"Umbrel"}[p] || p);
  let apps = [], categories = {}, page = 0;
  const pageSize = 6;
  // Security checks are specific to the signed files offered for this version.
  let checks = {};
  function checkStatus(app, now = Date.now()) {
    const pending = ["Check pending","pending","Atoll has yet to verify every signed build for this version."];
    const row = checks?.[app.id];
    if (!row || row.version !== app.version) return pending;
    const cves = Array.isArray(row.cves) ? row.cves.filter(x=>/^CVE-\d{4}-\d{4,}$/.test(x)) : [];
    if (row.state === "affected" || cves.length) {
      return ["Known CVE","affected","Atoll has confirmed a vulnerability. "+cves.join(", ")];
    }
    const review = ["Under review","review","An advisory needs review. Its impact on this build is unconfirmed."];
    if (row.state === "review" || row.advisory) {
      if (/^GHSA-[a-z0-9-]{14}$/.test(row.advisory)) review[2] += " "+row.advisory;
      return review;
    }
    const digest = x=>typeof x==="string" && /^[a-f0-9]{64}$/.test(x);
    const builds = app.signedBuilds;
    const archs = Object.keys(builds || {});
    if (row.state !== "clear" || !/^[a-f0-9]{40}$/.test(row.source) ||
        !archs.length || archs.length !== Object.keys(row.architectures || {}).length ||
        !archs.every(cpu=>["aarch64","x86_64"].includes(cpu) && digest(builds[cpu]) &&
          row.architectures[cpu]===builds[cpu] && digest(row.scans?.[cpu])) ||
        !digest(row.scans?.wrapper) || !digest(row.scans?.browser) ||
        Object.keys(row).some(key=>!["state","checked","source","version","architectures","scans"].includes(key))) return pending;
    const day = Date.parse(row.checked+"T00:00:00Z");
    if (!Number.isFinite(day) || new Date(day).toISOString().slice(0,10)!==row.checked || now<day) return pending;
    if (now-day>=2*86400000) return ["Recheck due","pending","Last complete check on "+row.checked+". Current coverage is pending."];
    return ["No known CVEs","clear","Atoll found no known vulnerabilities in the checked components on "+row.checked+". New issues can emerge."];
  }
  function securityLabel(app, detail, platform) {
    // The signed StartOS inventory cannot clear a separate Umbrel image.
    const [label,state,explanation]=platform==="start9" ? checkStatus(app) :
      ["Check pending","pending","Atoll has not verified this platform’s image."];
    const prefix=app.platforms.length>1 ? platformName(platform)+" · " : "";
    const badge=el("span",prefix+label,"security "+state);
    const when=checks?.[app.id]?.checked;
    if (state==="clear") { const date=el("time"," · "+when); date.dateTime=when; badge.append(date); }
    badge.title=explanation;
    detail.append(el("p",prefix+explanation,"security-note"));
    return badge;
  }
  function card(app) {
    const c = el("article", null, "app");
    const icon = el("img"); icon.alt = ""; icon.loading = "lazy"; icon.src = app.icon;
    if (app.id === "paseo") icon.style.backgroundColor = "#34364a";
    const detail = el("details");
    const links = el("div", null, "links");
    for (const [label, dest] of [["Install guide","#install"],["Website",app.site],["Source",app.source]]) {
      if (!dest || !(dest === "#install" || /^https?:\/\//i.test(dest))) continue;
      const a = el("a",label); a.href = dest; links.append(a);
    }
    detail.append(el("summary","App details"),el("p",[app.version && "v"+app.version,...(app.categories||[]).map(c=>categories[c]||c)].filter(Boolean).join(" · "),"meta"),links);
    c.append(icon,el("h3",app.name),el("p",app.description),el("span",(app.platforms||[]).map(platformName).join(" · "),"meta"));
    for (const platform of app.platforms) {
      if (!$("platform").value || platform===$("platform").value) c.append(securityLabel(app,detail,platform));
    }
    c.append(detail);
    return c;
  }
  function render() {
    const query = $("search").value.trim().toLowerCase(), platform = $("platform").value, cat = $("category").value;
    const list = apps.filter(a=>(!platform || a.platforms.includes(platform)) && (!cat || a.categories.includes(cat)) && [a.name,a.id,a.description,...a.categories.map(c=>categories[c]||c)].join(" ").toLowerCase().includes(query));
    $("result-count").textContent = list.length+" "+(list.length===1?"app":"apps");
    $("grid").replaceChildren(...list.slice(page*pageSize,(page+1)*pageSize).map(card));
    $("pager").replaceChildren();
    if (!list.length) {
      $("grid").append(el("p","No matching apps.","empty"));
      const b=el("button","Clear filters"); b.onclick=()=>{for(const id of ["search","platform","category"]) $(id).value="";page=0;render();$("search").focus()}; $("pager").append(b); return;
    }
    if (list.length<=pageSize) return;
    $("pager").append(el("span","Page "+(page+1)+" of "+Math.ceil(list.length/pageSize)));
    for(const [text,step] of [["Previous",-1],["Next",1]]) {
      const b=el("button",text); b.disabled=page+step<0 || (page+step)*pageSize>=list.length;
      b.onclick=()=>{page+=step; render(); $("catalog-title").tabIndex=-1;$("catalog-title").focus()};$("pager").append(b);
    }
  }
  // Load the catalog even when the check feed is unavailable.
  fetch("security.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).then(data=>{
    checks=data;
    if (apps.length) render();
  }).catch(()=>{ checks={}; });
  fetch("packages.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
    categories=data.categories||{};
    const featured=["syncthing","umap","paseo"], rank=id=>featured.includes(id)?featured.indexOf(id):featured.length;
    apps=data.packages.slice().sort((a,b)=>rank(a.id)-rank(b.id)||a.name.localeCompare(b.name));
    for (const id of [...new Set(apps.flatMap(a=>a.categories||[]))].sort((a,b)=>(categories[a]||a).localeCompare(categories[b]||b))) $("category").add(new Option(categories[id]||id,id));
    for (const id of ["search","platform","category"]) $(id).addEventListener(id==="search"?"input":"change",()=>{page=0;render()});
    render();
    // Recheck time limits even on an always-visible display.
    const expireChecks=()=>{
      if (!document.hidden) document.querySelectorAll("#grid .security.clear").forEach(b=>{
        const day=Date.parse(b.querySelector("time").dateTime+"T00:00:00Z");
        if (Date.now()-day>=2*86400000) render();
      });
    };
    document.addEventListener("visibilitychange",expireChecks);
    setInterval(expireChecks,60000);
  }).catch(()=>{$("grid").textContent="The catalog could not load. Reload the page or use the Start9 Marketplace link above."});
  document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{
    try {await navigator.clipboard.writeText(b.dataset.copy);$("copy-status").textContent="Address copied."}catch{const r=document.createRange();r.selectNodeContents(b.previousElementSibling);const s=getSelection();s.removeAllRanges();s.addRange(r);$("copy-status").textContent="Address selected. Use your device’s Copy command."}
  });
})();
