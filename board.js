
    const DATA = JSON.parse(document.getElementById("jobs-data").textContent);
    const JOBS = DATA.jobs || [];
    let workFilter = "All";
    let familyFilter = "All";
    let openJob = null;

    function esc(s) {
      return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    function fmtDays(d, posted) {
      if (d === null || d === undefined) return "Posted date unknown";
      if (d === 0) return "Posted today (" + posted + ")";
      if (d === 1) return "1 day ago (" + posted + ")";
      return d + " days ago (" + posted + ")";
    }
    function renderCard(j) {
      const hm = j.hiringManager || {};
      const hmHtml = hm.name
        ? esc(hm.name) + (hm.title ? ", " + esc(hm.title) : "") + " (" + esc(hm.confidence) + ")" + (hm.sourceUrl ? ' · <a href="' + esc(hm.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(hm.sourceLabel || "Source") + "</a>" : "")
        : "Not found";
      const warms = j.warmPaths || [];
      const warmHtml = warms.length
        ? warms.map(w => '<a href="' + esc(w.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(w.label) + "</a> — " + esc(w.detail)).join(" · ")
        : "Not found";
      const fortune = j.fortuneRank ? (j.fortuneList === "Fortune 500" ? "F500" : "F1000") + " #" + j.fortuneRank : "";
      const open = openJob === j.id;
      const days = j.daysSincePosted == null ? "Posted date unknown" : j.daysSincePosted === 0 ? "Posted today (" + j.posted + ")" : j.daysSincePosted + "d ago (" + j.posted + ")";
      const extraHtml = "#" + j.rank + " · " + esc(j.family) + " · " + esc(j.applicationStatus || "Not applied") + (j.fortuneRank ? ' · <a href="' + esc(j.fortuneSource) + '" target="_blank" rel="noopener noreferrer">' + esc(j.fortuneList + " #" + j.fortuneRank + (j.fortuneParent ? " (" + j.fortuneParent + ")" : "") + " · " + j.fortuneYear) + "</a>" : "");
      return `<article class="job-row" id="job-${j.rank}">
  <button type="button" class="row-summary" aria-expanded="${open}" aria-controls="details-${j.rank}">
    <span class="rank">#${j.rank}</span>
    <span class="fortune">${esc(fortune)}</span>
    <span class="co" title="${esc(j.company)}">${esc(j.company)}</span>
    <span class="title" title="${esc(j.title)}">${esc(j.title)}</span>
    <span class="pay-val">${esc(j.payLabel)}</span>
    <span class="match">${j.matchScore}%</span>
  </button>
  <div class="row-details" id="details-${j.rank}" ${open ? "" : "hidden"}>
    <div><strong>${esc(j.title)}</strong></div>
    <div>${esc(j.workType)} · ${esc(j.location)}${j.workNote && j.workNote !== j.workType ? " (" + esc(j.workNote) + ")" : ""} · ${esc(days)}</div>
    ${j.rank <= 8 && j.topPickReason ? "<div><strong>Top pick:</strong> " + esc(j.topPickReason) + "</div>" : ""}
    <div><strong>Why it fits:</strong> ${esc(j.why)}</div>
    <div><strong>Hiring lead:</strong> ${hmHtml}</div>
    <div><strong>Warm paths:</strong> ${warmHtml}</div>
    <div><strong>Pay source:</strong> ${j.payKind === "posted" ? "Posted range" : "Estimated pay"} · ${esc(j.payBasis)}</div>
    <div class="extra-detail">${extraHtml}</div>
    <div class="links"><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">Open job posting</a><a href="${esc(j.linkedinConnectionsUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn: find your connections</a></div>
    <div class="apply-row">To apply, text Job Scout:&nbsp;<strong>apply #${j.rank}</strong></div>
  </div>
</article>`;
    }

    document.getElementById("subtitle").textContent = JOBS.length + " roles · updated " + DATA.lastUpdated.split(",")[0] + " · refreshes Mondays";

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

      if (!list.some(j => j.id === openJob)) openJob = null;
      const activeFilters = [
        workFilter !== "All", minMatch > 0, minPay > 0, st !== "All", status !== "All", fortune !== "All", sortBy !== "rank"
      ].filter(Boolean).length;
      document.getElementById("filters-toggle").textContent = "Filters" + (activeFilters ? " (" + activeFilters + ")" : "");
      document.getElementById("count-cap").textContent = "Showing " + list.length + " of " + JOBS.length + " roles";
      let markup = "";
      list.forEach((j, index) => {
        if (sortBy === "rank") {
          if (index === 0 && j.rank <= 8) markup += '<div class="list-label">Top 8 this week</div>';
          if (j.rank > 8 && (index === 0 || list[index - 1].rank <= 8)) markup += '<div class="list-label">More roles</div>';
        }
        markup += renderCard(j);
      });
      document.getElementById("all-grid").innerHTML = list.length ? markup : '<div class="empty">No roles match your filters.</div>';
    }

    document.getElementById("all-grid").addEventListener("click", event => {
      const button = event.target.closest(".row-summary");
      if (!button) return;
      const row = button.closest(".job-row");
      const rank = Number(row.id.replace("job-", ""));
      const job = JOBS.find(j => j.rank === rank);
      const willOpen = openJob !== job.id;
      document.querySelectorAll("#all-grid .row-summary").forEach(b => {
        b.setAttribute("aria-expanded", "false");
        b.nextElementSibling.hidden = true;
      });
      openJob = willOpen ? job.id : null;
      if (willOpen) {
        button.setAttribute("aria-expanded", "true");
        button.nextElementSibling.hidden = false;
      }
    });

    document.getElementById("filters-toggle").addEventListener("click", () => {
      const panel = document.getElementById("filters-panel");
      panel.hidden = !panel.hidden;
      document.getElementById("filters-toggle").setAttribute("aria-expanded", String(!panel.hidden));
    });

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
  