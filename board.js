
    const DATA = JSON.parse(document.getElementById("jobs-data").textContent);
    const JOBS = DATA.jobs || [];
    let workFilter = "All";
    let familyFilter = "All";

    function esc(s) {
      return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    function fmtDays(d, posted) {
      if (d === null || d === undefined) return "Posted date unknown";
      if (d === 0) return "Posted today (" + posted + ")";
      if (d === 1) return "1 day ago (" + posted + ")";
      return d + " days ago (" + posted + ")";
    }
    function renderCard(j, isTop) {
      const matchCls = j.matchScore >= 88 ? "match-hi" : (j.matchScore >= 80 ? "match-mid" : "");
      const hm = j.hiringManager || {};
      const hmHtml = hm.name
        ? esc(hm.name) + (hm.title ? ", " + esc(hm.title) : "") + " (" + esc(hm.confidence) + ")" + (hm.sourceUrl ? ' · <a href="' + esc(hm.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(hm.sourceLabel || "Source") + "</a>" : "")
        : "Not found in public org listings";
      const warms = j.warmPaths || [];
      const warmHtml = warms.length
        ? warms.map(w => '<a href="' + esc(w.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(w.label) + "</a> — " + esc(w.detail)).join(" · ")
        : "No public ex-Walmart/WHF exec verified yet";
      return `
        <article class="card" id="${isTop ? "top-" : "job-"}${j.rank}">
          <div class="rank-block">
            <div class="rank" aria-label="Rank ${j.rank}">#${j.rank}</div>
            <div class="fortune">${j.fortuneRank !== null && j.fortuneRank !== undefined ? '<a href="' + esc(j.fortuneSource) + '" target="_blank" rel="noopener noreferrer">' + esc(j.fortuneList + " #" + j.fortuneRank + (j.fortuneParent ? " (" + j.fortuneParent + ")" : "")) + "</a> <small>· " + esc(j.fortuneYear) + "</small>" : esc(j.fortuneList || "Not ranked")}</div>
          </div>
          <div class="card-main">
  <div class="co">${esc(j.company)}</div>
  <div class="title" title="${esc(j.title)}">${esc(j.title)}</div>
</div>
<div class="pay-val">${esc(j.payLabel)}</div>
<div class="card-summary">${esc([j.workType, j.daysSincePosted == null ? "Date unknown" : j.daysSincePosted === 0 ? "Today" : j.daysSincePosted + "d ago", j.matchScore + "% match"].join(" · "))}</div>
<details class="card-details">
  <summary>Details</summary>
  <div class="meta">
    ${isTop && j.topPickReason ? '<div class="why"><strong>Top pick:</strong> ' + esc(j.topPickReason) + "</div>" : ""}
    <div class="why"><strong>Why it fits:</strong> ${esc(j.why)}</div>
    <div><strong>Title:</strong> ${esc(j.title)}</div>
    <div><strong>Location:</strong> ${esc(j.location)}${j.workNote ? " (" + esc(j.workNote) + ")" : ""}</div>
    <div><strong>Pay source:</strong> ${j.payKind === "posted" ? "Posted range" : "Estimated pay"} · ${esc(j.payBasis)}</div>
    <div><strong>Posted:</strong> ${esc(j.posted || "Unknown")} · ${esc(j.family)}</div>
    <div><strong>Status:</strong> ${esc(j.applicationStatus || "Not applied")}</div>
    <div><strong>Hiring lead:</strong> ${hmHtml}</div>
    <div><strong>Warm paths:</strong> ${warmHtml}</div>
    <div class="links">
      <a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">Open job posting</a>
      <a href="${esc(j.linkedinConnectionsUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn: find your connections</a>
    </div>
  </div>
</details>
<div class="apply-row"><span>To apply, text Job Scout: <strong>apply #${j.rank}</strong></span></div>
</article>
      `;
    }

    document.getElementById("subtitle").textContent = JOBS.length + " live leadership roles, updated " + DATA.lastUpdated + ".";
    document.getElementById("formula-note").textContent = "Match % combines your experience, pay, seniority, work location, posting age, company size, and connections.";

    const remoteN = JOBS.filter(j => j.workType === "Remote").length;
    const hybridN = JOBS.filter(j => j.workType === "Hybrid").length;
    const onsiteN = JOBS.filter(j => j.workType === "On-site").length;
    const hmN = JOBS.filter(j => j.hiringManager && j.hiringManager.name).length;
    const warmN = JOBS.filter(j => j.warmPaths && j.warmPaths.length > 0).length;

    document.getElementById("metrics").innerHTML = [
      { val: JOBS.length, lbl: "Live $300K+ roles", det: "Verified open " + DATA.lastUpdated },
      { val: remoteN, lbl: "Remote roles", det: hybridN + " hybrid · " + onsiteN + " on-site" },
      { val: (JOBS[0]?.matchScore ?? 0) + "%", lbl: "Top match", det: (JOBS[0]?.company ?? "") + " (#1)" },
      { val: hmN + " / " + warmN, lbl: "Hiring leads / warm paths", det: "Named org leads / verified intros" },
    ].map(m => '<div class="metric"><div class="val">' + esc(m.val) + '</div><div class="lbl">' + esc(m.lbl) + '</div><div class="det">' + esc(m.det) + "</div></div>").join("");

    document.getElementById("top8-grid").innerHTML = [...JOBS].sort((a, b) => a.rank - b.rank).slice(0, 8).map(j => renderCard(j, true)).join("");

    const families = ["All","AI","Retail & Ops","Supply Chain & Logistics","Ecommerce & Digital","Policy","Chief of Staff"];
    function renderFamilies() {
      document.getElementById("family-filter").innerHTML = families.map(f => {
        const count = f === "All" ? JOBS.length : JOBS.filter(j => j.family === f).length;
        const active = familyFilter === f;
        return '<button type="button" class="' + (active ? "active" : "") + '" data-family="' + esc(f) + '" aria-pressed="' + active + '">' + esc(f) + " (" + count + ")</button>";
      }).join("");
      document.querySelectorAll("#family-filter button").forEach(btn => {
        btn.addEventListener("click", () => { familyFilter = btn.dataset.family; renderFamilies(); renderAll(); });
      });
    }
    renderFamilies();
    function jobStates(j) {
      if (j.state !== "Multiple") return [j.state];
      return Array.from(new Set((j.location.match(/,\s*([A-Z]{2})(?=;|$)/g) || []).map(x => x.replace(/[,\s]/g, ""))));
    }
    const states = ["All", ...Array.from(new Set(JOBS.flatMap(j => jobStates(j)))).sort()];
    document.getElementById("state-filter").innerHTML = states.map(s => '<option value="' + esc(s) + '">' + esc(s === "All" ? "All states" : s) + "</option>").join("");

    const workTypes = ["All", "Remote", "NWA", "Hybrid", "On-site"];
    document.getElementById("sort-by").value = "rank";
    window.addEventListener("pageshow", () => {
      document.getElementById("sort-by").value = "rank";
      renderAll();
    });

    function renderSeg() {
      document.getElementById("work-seg").innerHTML = workTypes.map(w => {
        const cnt = w === "All" ? JOBS.length : JOBS.filter(j => j.workType === w).length;
        return '<button type="button" class="' + (workFilter === w ? "active" : "") + '" data-w="' + esc(w) + '">' + esc(w) + " (" + cnt + ")</button>";
      }).join("");
      document.querySelectorAll("#work-seg button").forEach(btn => {
        btn.addEventListener("click", () => { workFilter = btn.dataset.w; renderSeg(); renderAll(); });
      });
    }

    function renderAll() {
      const minMatch = Number(document.getElementById("min-match").value);
      const minPay = Number(document.getElementById("min-pay").value);
      const fam = familyFilter;
      const st = document.getElementById("state-filter").value;
      const status = document.getElementById("status-filter").value;
      const sortBy = document.getElementById("sort-by").value || "rank";
      const fortune = document.getElementById("fortune-filter").value;
      const q = document.getElementById("search-input").value.trim().toLowerCase();

      let list = JOBS.filter(j => {
        if (workFilter !== "All" && j.workType !== workFilter) return false;
        if (j.matchScore < minMatch) return false;
        if (j.payHigh < minPay) return false;
        if (fam !== "All" && j.family !== fam) return false;
        if (st !== "All" && !jobStates(j).includes(st)) return false;
        if (status !== "All" && (j.applicationStatus || "Not applied") !== status) return false;
        if (fortune === "500" && j.fortuneList !== "Fortune 500") return false;
        if (q) {
          const hay = (j.title + " " + j.company + " " + j.location + " " + j.family + " " + j.why + " " + (j.hiringManager?.name || "") + " " + (j.warmPaths || []).map(w => w.label + " " + w.detail).join(" ")).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (sortBy === "rank") list.sort((a, b) => a.rank - b.rank);
      else if (sortBy === "match") list.sort((a, b) => b.matchScore - a.matchScore || a.rank - b.rank);
      else if (sortBy === "pay") list.sort((a, b) => b.payHigh - a.payHigh || b.payLow - a.payLow || a.rank - b.rank);
      else if (sortBy === "fresh") list.sort((a, b) => (a.daysSincePosted ?? 999) - (b.daysSincePosted ?? 999) || a.rank - b.rank);

      document.getElementById("all-heading").textContent = "All " + JOBS.length + " ranked roles";
      document.getElementById("count-cap").textContent = "Showing " + list.length + " of " + JOBS.length + " roles · Default sort is Recommended rank";
      document.getElementById("all-grid").innerHTML = list.length
        ? list.map(j => renderCard(j, false)).join("")
        : '<div class="empty">No roles match your current filters. Click Reset to view all ' + JOBS.length + ' roles.</div>';
    }

    ["min-match", "min-pay", "state-filter", "status-filter", "fortune-filter", "sort-by"].forEach(id => {
      document.getElementById(id).addEventListener("change", renderAll);
    });
    document.getElementById("search-input").addEventListener("input", renderAll);
    document.getElementById("reset-btn").addEventListener("click", () => {
      workFilter = "All";
      document.getElementById("min-match").value = "0";
      document.getElementById("min-pay").value = "0";
      familyFilter = "All";
      document.getElementById("state-filter").value = "All";
      document.getElementById("status-filter").value = "All";
      document.getElementById("fortune-filter").value = "All";
      document.getElementById("sort-by").value = "rank";
      document.getElementById("search-input").value = "";
      renderSeg();
      renderFamilies();
      renderAll();
    });

    renderSeg();
    renderAll();
  