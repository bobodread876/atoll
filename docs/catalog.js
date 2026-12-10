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
    c.append(icon,el("h3",app.name),el("p",app.description),el("span",(app.platforms||[]).map(platformName).join(" · "),"meta"),detail);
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
  fetch("packages.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
    categories=data.categories||{};
    const featured=["syncthing","umap","paseo"], rank=id=>featured.includes(id)?featured.indexOf(id):featured.length;
    apps=data.packages.slice().sort((a,b)=>rank(a.id)-rank(b.id)||a.name.localeCompare(b.name));
    for (const id of [...new Set(apps.flatMap(a=>a.categories||[]))].sort((a,b)=>(categories[a]||a).localeCompare(categories[b]||b))) $("category").add(new Option(categories[id]||id,id));
    for (const id of ["search","platform","category"]) $(id).addEventListener(id==="search"?"input":"change",()=>{page=0;render()});
    render();
  }).catch(()=>{$("grid").textContent="The catalog could not load. Reload the page or use the Start9 Marketplace link above."});
  document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{
    try {await navigator.clipboard.writeText(b.dataset.copy);$("copy-status").textContent="Address copied."}catch{const r=document.createRange();r.selectNodeContents(b.previousElementSibling);const s=getSelection();s.removeAllRanges();s.addRange(r);$("copy-status").textContent="Address selected. Use your device’s Copy command."}
  });
})();
