const DATA = JSON.parse(document.getElementById("jobs-data").textContent);
const JOBS = DATA.jobs || [];
let workFilter = "All";
let familyFilter = "All";
let wmCompOnly = false;
let krogerOnly = false;
let vpOnly = false;
let beatsOnly = false;
let noMoveOnly = false;
let twoDaysOnly = false;

let starredOnly = false;
let newOnly = false;
const STAR_STORAGE_KEY = "jobs300k-starred-v1";
let starOverrides = Object.create(null);
let starStorageFailed = false;

function saveStars() {
  try {
    localStorage.setItem(STAR_STORAGE_KEY, JSON.stringify(starOverrides));
    starStorageFailed = false;
  } catch (e) {
    starStorageFailed = true;
  }
}
function loadStars() {
  if (starStorageFailed) return;
  try {
    const saved = JSON.parse(localStorage.getItem(STAR_STORAGE_KEY) || "{}");
    const out = Object.create(null);
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      Object.keys(saved).forEach(id => {
        const v = saved[id];
        if (v && typeof v.starred === "boolean") out[id] = { starred: v.starred, published: v.published === true };
      });
    }
    starOverrides = out;
  } catch (e) {
    return;
  }
  // If Job Scout changes a published star, that new published value takes effect.
  let changed = false;
  JOBS.forEach(j => {
    const id = String(j.id);
    const entry = starOverrides[id];
    if (entry && entry.published !== (j.starred === true)) {
      delete starOverrides[id];
      changed = true;
    }
  });
  if (changed) saveStars();
}
function isStarred(j) {
  const entry = starOverrides[String(j.id)];
  return entry ? entry.starred : j.starred === true;
}
const HIDDEN_STORAGE_KEY = "jobs300k-hidden-v1";
let hiddenOverrides = Object.create(null);
let hiddenStorageFailed = false;
let hiddenOnly = false;
let hiddenToastTimer = null;
let undoHidden = null;

function loadHidden() {
  if (hiddenStorageFailed) return;
  try {
    const saved = JSON.parse(localStorage.getItem(HIDDEN_STORAGE_KEY) || "{}");
    const out = Object.create(null);
    if (Array.isArray(saved)) {
      saved.forEach(id => { if (typeof id === "string") out[id] = { hidden: true }; });
    } else if (saved && typeof saved === "object") {
      Object.keys(saved).forEach(id => {
        const v = saved[id];
        if (v === true) out[id] = { hidden: true };
        else if (v && typeof v.hidden === "boolean") out[id] = v;
      });
    }
    hiddenOverrides = out;
  } catch (e) {
    return;
  }
  // Retain local dismissals even when a weekly refresh temporarily omits a role.
  let changed = false;
  JOBS.forEach(j => {
    const id = String(j.id);
    const v = hiddenOverrides[id];
    if (v && v.hidden === false && j.hidden !== true) {
      delete hiddenOverrides[id];
      changed = true;
    }
  });
  if (changed) saveHidden();
}
function saveHidden() {
  try {
    localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(hiddenOverrides));
    hiddenStorageFailed = false;
  } catch (e) {
    hiddenStorageFailed = true;
  }
}
function isHidden(j) {
  const v = hiddenOverrides[String(j.id)];
  if (v && v.hidden === true) return true;
  if (v && v.hidden === false && j.hidden === true) return false;
  return j.hidden === true;
}
function visibleJobs() { return JOBS.filter(j => !isHidden(j)); }
loadHidden();

function hideButton(j, inModal) {
  if (isHidden(j)) {
    return '<button type="button" class="restore-btn' + (inModal ? " modal-restore" : "") + '" data-restore-id="' + esc(j.id) +
      '" aria-label="' + esc("Restore " + j.company + " — " + j.title) + '">Restore</button>';
  }
  return '<button type="button" class="hide-toggle ' + (inModal ? "modal-hide" : "card-hide") + '" data-hide-id="' + esc(j.id) +
    '" aria-label="' + esc("Hide " + j.company + " — " + j.title) + '" title="Hide this job"><span aria-hidden="true">✕</span>' +
    (inModal ? " Hide" : "") + "</button>";
}

function isNew(j) {
  return typeof j.daysSincePosted === "number" && j.daysSincePosted >= 0 && j.daysSincePosted <= 7;
}
function starButton(j, inModal) {
  const on = isStarred(j);
  return '<button type="button" class="star-toggle ' + (inModal ? "modal-star" : "card-star") + (on ? " is-starred" : "") +
    '" data-star-id="' + esc(j.id) + '" aria-pressed="' + on + '" aria-label="' +
    esc((on ? "Unstar " : "Star ") + j.company + " — " + j.title) + '" title="' +
    (on ? "Remove star" : "Star for later") + '"><span aria-hidden="true">' + (on ? "★" : "☆") + "</span></button>";
}
function syncModalStar() {
  const slot = document.getElementById("modal-star-slot");
  if (!slot) return;
  const j = JOBS.find(x => String(x.id) === slot.dataset.jobId);
  if (j) slot.innerHTML = hideButton(j, true) + starButton(j, true);
}
function toggleStar(id, inModal) {
  const j = JOBS.find(x => String(x.id) === String(id));
  if (!j) return;
  loadStars();
  const key = String(j.id);
  const next = !isStarred(j);
  const published = j.starred === true;
  if (next === published) delete starOverrides[key];
  else starOverrides[key] = { starred: next, published: published };
  saveStars();
  syncModalStar();
  renderAll();
  const scope = inModal ? document.getElementById("modal-star-slot") : document;
  const target = Array.from(scope.querySelectorAll(inModal ? ".modal-star" : ".card-star")).find(b => b.dataset.starId === key);
  (target || document.getElementById("starred-btn")).focus({ preventScroll: true });
}
loadStars();

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtDays(d, posted) {
  if (d === null || d === undefined) return "Posted date unknown";
  if (d === 0) return "Posted today (" + posted + ")";
  if (d === 1) return "1 day ago (" + posted + ")";
  return d + " days ago (" + posted + ")";
}

function noMoveNeeded(j) {
  if (typeof j.worksForMe === "boolean") return j.worksForMe;
  return j.workType === "Remote" || j.workType === "NWA" ||
    /\b(bentonville|rogers|springdale|fayetteville)\b.{0,20}\b(ar|arkansas)\b/i.test(j.location || "");
}

function officeFitHtml(j) {
  if (!j.officeFit) return "";
  const cls = j.officeFit === "2 days or fewer" ? "card-fit-yes" : j.officeFit === "3+ days" ? "card-fit-more" : "card-fit-unknown";
  return '<div class="card-fit ' + cls + '">' + esc(j.officeFit) + "</div>";
}
function shortLoc(j) {
  if (j.workType === "Remote" && j.officeCard === "Remote · location restricted") return j.location;
  if (j.workType === "Remote") return "Remote";
  if (j.workType === "NWA") return j.location || "Bentonville, AR";
  const loc = (j.location || "").split(";")[0].replace(/,\s*USA$/i, "").trim();
  return loc || j.workType || "";
}

function shortPay(j) {
  if (j.cardPayLabel) return j.cardPayLabel;
  return j.payLabel || "Pay not posted";
}

function renderCard(j, isTop8) {
  const fortune = j.fortuneRank
    ? (j.fortuneList === "Fortune 500" ? "F500" : "F1000") + " #" + j.fortuneRank
    : "";
  const internalHtml = j.internalTag ? '<span class="card-internal">' + esc(j.internalTag) + "</span>" : "";
  return `<div class="card-wrap"><button type="button" class="job-card${isTop8 ? " is-top8" : ""}${isStarred(j) ? " starred-card" : ""}${isHidden(j) ? " hidden-card" : ""}" data-rank="${j.rank}" data-job-id="${esc(j.id)}" aria-label="${esc(j.company)} — ${esc(j.title)}">
  <div class="card-top">
    <span class="card-rank">#${j.rank}</span>
    <span class="card-match" title="Match score">${esc(j.matchScore)}%</span>
    ${fortune ? '<span class="card-fortune">· ' + esc(fortune) + "</span>" : ""}
    ${internalHtml}
    ${isNew(j) ? '<span class="card-new">NEW</span>' : ""}
    ${j.beatsWalmart ? '<span class="card-new">Beats Walmart</span>' : ""}
  </div>
  <div class="card-co" title="${esc(j.company)}">${esc(j.company)}</div>
  <div class="card-title" title="${esc(j.title)}">${esc(j.title)}</div>
  <div class="card-pay">${esc(shortPay(j))}</div>
  <div class="card-place">
  <div class="card-loc" title="${esc(j.location)}">${esc(shortLoc(j))}</div>
    ${j.officeCard ? '<div class="card-office">' + esc(j.officeCard) + "</div>" : ""}
    ${officeFitHtml(j)}
  </div>
</button>${isHidden(j) ? '<div class="card-restore">' + hideButton(j, false) + '</div>' : starButton(j, false) + hideButton(j, false)}</div>`;
}

function openModal(j) {
  const hm = j.hiringManager || {};
  const hmHtml = hm.name
    ? esc(hm.name) + (hm.title ? ", " + esc(hm.title) : "") + " (" + esc(hm.confidence) + ")" +
      (hm.sourceUrl ? ' · <a href="' + esc(hm.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(hm.sourceLabel || "Source") + "</a>" : "")
    : "Not found";
  const warms = j.warmPaths || [];
  const warmHtml = warms.length
    ? warms.map(w => '<a href="' + esc(w.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(w.label) + "</a> — " + esc(w.detail)).join("<br>")
    : "Not found";
  const fortuneLine = j.fortuneRank
    ? '<a href="' + esc(j.fortuneSource) + '" target="_blank" rel="noopener noreferrer">' + esc(j.fortuneList + " #" + j.fortuneRank + (j.fortuneParent ? " (" + j.fortuneParent + ")" : "") + " · " + j.fortuneYear) + "</a>"
    : esc(j.fortuneList || "Not ranked");

  document.getElementById("modal-body").innerHTML = `
    <div id="modal-star-slot" data-job-id="${esc(j.id)}">${hideButton(j, true)}${starButton(j, true)}</div>
    <div class="m-kicker">#${j.rank} · ${esc(j.family)} · ${fortuneLine}${j.internalTag ? " · " + esc(j.internalTag) : ""}</div>
    <h2 class="m-co" id="modal-title">${esc(j.company)}</h2>
    <div class="m-title">${esc(j.title)}</div>
    <div class="m-pills">
      <span class="m-pill m-pill-match">${j.matchScore}% match</span>
      ${j.walmartCompetitor ? '<span class="m-pill m-pill-comp">Walmart competitor</span>' : ""}
      <span class="m-pill m-pill-pay">${esc(shortPay(j))}</span>
      <span class="m-pill">${esc(j.workType)} · ${esc(j.location)}</span>
      <span class="m-pill">${esc(fmtDays(j.daysSincePosted, j.posted))}</span>
    </div>
    ${j.rank <= 8 && j.topPickReason ? '<div class="m-block"><strong>Top pick reason</strong>' + esc(j.topPickReason) + "</div>" : ""}
    <div class="m-block"><strong>Why it fits</strong>${esc(j.why)}</div>
    <div class="m-block"><strong>Posted pay</strong>${esc(j.cardPayLabel || "Pay not posted")}</div>
    ${j.estimateDetail ? '<div class="m-block"><strong>Our estimate of total incl. bonus/stock</strong>' + esc(j.estimateDetail) + "</div>" : ""}
    <div class="m-block"><strong>Pay source</strong>${esc(j.payBasis)}</div>
    <div class="m-block"><strong>Listing source</strong>${esc(j.source || "Company careers")}</div>
    <div class="m-block"><strong>Likely hiring manager</strong>${hmHtml}</div>
    <div class="m-block"><strong>Warm paths</strong>${warmHtml}</div>
    <div class="m-block"><strong>Office days</strong>${esc(j.officeDays || "Not stated")}${officeFitHtml(j)}</div>
    ${j.travel ? '<div class="m-block"><strong>Travel</strong>' + esc(j.travel) + "</div>" : ""}
    <div class="m-actions">
      <a class="m-btn-primary" href="${esc(j.url)}" target="_blank" rel="noopener noreferrer">Open job posting &nearr;</a>
      <a class="m-btn-secondary" href="${esc(j.linkedinConnectionsUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn: 1st/2nd connections &nearr;</a>
    </div>
    <div class="m-apply">To apply, text Job Scout: <strong>apply #${j.rank}</strong> · Status: ${esc(j.applicationStatus || "Not applied")}</div>
  `;
  const modal = document.getElementById("job-modal");
  modal.hidden = false;
  document.body.classList.add("modal-open");
  document.getElementById("modal-close").focus();
}

function closeModal() {
  document.getElementById("job-modal").hidden = true;
  document.body.classList.remove("modal-open");
}

document.getElementById("modal-close").addEventListener("click", closeModal);
document.getElementById("job-modal").addEventListener("click", e => {
  if (e.target === e.currentTarget) closeModal();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !document.getElementById("job-modal").hidden) closeModal();
});

function renderSubtitle() {
  document.getElementById("subtitle").textContent =
    visibleJobs().length + " live roles · updated " + DATA.lastUpdated.split(",")[0] + " · refreshes Mondays";
}
renderSubtitle();

const families = ["All", "Retail & Ops", "Merchandising", "Ecommerce & Digital", "Supply Chain & Logistics", "AI", "Policy", "Chief of Staff"];
function renderFamilies() {
  document.getElementById("family-filter").innerHTML = families.map(f => {
    const visible = visibleJobs();
    const count = f === "All" ? visible.length : visible.filter(j => j.family === f).length;
    const active = familyFilter === f;
    return '<button type="button" class="' + (active ? "active" : "") + '" data-family="' + esc(f) + '" aria-pressed="' + active + '">' + esc(f) + " (" + count + ")</button>";
  }).join("");
  document.querySelectorAll("#family-filter button").forEach(btn => {
    btn.addEventListener("click", () => { hiddenOnly = false; familyFilter = btn.dataset.family; renderFamilies(); renderAll(); });
  });
}
renderFamilies();

function jobStates(j) {
  if (j.state !== "Multiple") return [j.state];
  return Array.from(new Set((j.location.match(/,\s*([A-Z]{2})(?=;|$|\s)/g) || []).map(x => x.replace(/[,\s]/g, ""))));
}
function renderLocationFilters() {
  const populate = (id, values, allLabel) => {
    const el = document.getElementById(id);
    const current = el.value || "All";
    const options = ["All", ...Array.from(new Set(values)).sort()];
    if (!options.includes(current)) options.push(current);
    el.innerHTML = options.map(v => '<option value="' + esc(v) + '">' + esc(v === "All" ? allLabel : v) + "</option>").join("");
    el.value = current;
  };
  const visible = visibleJobs();
  populate("state-filter", visible.flatMap(j => jobStates(j)), "All states");
  populate("source-filter", visible.map(j => j.source || "Company careers"), "All sources");
}
renderLocationFilters();

const workTypes = ["All", "Remote", "NWA", "Hybrid", "On-site"];
function renderSeg() {
  document.getElementById("work-seg").innerHTML = workTypes.map(w => {
    const cnt = w === "All" ? visibleJobs().length : visibleJobs().filter(j => j.workType === w).length;
    const active = workFilter === w;
    return '<button type="button" class="' + (active ? "active" : "") + '" data-work="' + esc(w) + '" aria-pressed="' + active + '">' + esc(w) + " (" + cnt + ")</button>";
  }).join("");
  document.querySelectorAll("#work-seg button").forEach(btn => {
    btn.addEventListener("click", () => { hiddenOnly = false; workFilter = btn.dataset.work; renderSeg(); renderAll(); });
  });
}

function updateChipButtons() {
  const wmBtn = document.getElementById("wm-comp-btn");
  wmBtn.classList.toggle("active", wmCompOnly);
  wmBtn.setAttribute("aria-pressed", String(wmCompOnly));
  const starBtn = document.getElementById("starred-btn");
  starBtn.textContent = "★ Starred (" + visibleJobs().filter(isStarred).length + ")";
  starBtn.classList.toggle("active", starredOnly);
  starBtn.setAttribute("aria-pressed", String(starredOnly));
  const newBtn = document.getElementById("new-btn");
  newBtn.textContent = "New this week (" + visibleJobs().filter(isNew).length + ")";
  newBtn.classList.toggle("active", newOnly);
  newBtn.setAttribute("aria-pressed", String(newOnly));
  const nmBtn = document.getElementById("no-move-btn");
  nmBtn.textContent = "Works for me (" + visibleJobs().filter(noMoveNeeded).length + ")";
  nmBtn.classList.toggle("active", noMoveOnly);
  nmBtn.setAttribute("aria-pressed", String(noMoveOnly));
  const tdBtn = document.getElementById("two-days-btn");
  tdBtn.textContent = "2 days or fewer only (" + visibleJobs().filter(j => j.twoDaysOrFewer).length + ")";
  tdBtn.classList.toggle("active", twoDaysOnly);
  tdBtn.setAttribute("aria-pressed", String(twoDaysOnly));
  const hiddenBtn = document.getElementById("hidden-btn");
  hiddenBtn.textContent = "Hidden (" + JOBS.filter(isHidden).length + ")";
  hiddenBtn.classList.toggle("active", hiddenOnly);
  hiddenBtn.setAttribute("aria-pressed", String(hiddenOnly));
  wmBtn.textContent = "Walmart competitors (" + visibleJobs().filter(j => j.walmartCompetitor).length + ")";
  const kBtn = document.getElementById("kroger-btn");
  kBtn.textContent = "Kroger (" + visibleJobs().filter(j => /kroger|84\.51/i.test(j.company)).length + ")";
  kBtn.classList.toggle("active", krogerOnly);
  kBtn.setAttribute("aria-pressed", String(krogerOnly));
}

document.getElementById("wm-comp-btn").addEventListener("click", () => {
  wmCompOnly = !wmCompOnly;
  if (wmCompOnly) krogerOnly = false;
  updateChipButtons();
  renderAll();
});
document.getElementById("kroger-btn").addEventListener("click", () => {
  krogerOnly = !krogerOnly;
  if (krogerOnly) wmCompOnly = false;
  updateChipButtons();
  renderAll();
});

document.getElementById("vp-only-btn").addEventListener("click", () => {
  vpOnly = !vpOnly;
  renderAll();
});
document.getElementById("beats-walmart-btn").addEventListener("click", () => {
  beatsOnly = !beatsOnly;
  renderAll();
});
document.getElementById("starred-btn").addEventListener("click", () => {
  starredOnly = !starredOnly;
  renderAll();
});
document.getElementById("new-btn").addEventListener("click", () => {
  newOnly = !newOnly;
  renderAll();
});

document.getElementById("no-move-btn").addEventListener("click", () => {
  noMoveOnly = !noMoveOnly;
  if (!noMoveOnly) twoDaysOnly = false;
  renderAll();
});
document.getElementById("two-days-btn").addEventListener("click", () => {
  twoDaysOnly = !twoDaysOnly;
  if (twoDaysOnly) noMoveOnly = true;
  renderAll();
});

document.getElementById("hidden-btn").addEventListener("click", () => {
  hiddenOnly = !hiddenOnly;
  renderAll();
});
["wm-comp-btn", "kroger-btn", "starred-btn", "new-btn", "no-move-btn", "two-days-btn", "vp-only-btn", "beats-walmart-btn"].forEach(id => {
  document.getElementById(id).addEventListener("click", () => { hiddenOnly = false; }, true);
});
["min-match", "min-pay", "state-filter", "source-filter", "status-filter", "fortune-filter", "sort-by"].forEach(id => {
  document.getElementById(id).addEventListener("change", () => { hiddenOnly = false; }, true);
});
document.getElementById("search-input").addEventListener("input", () => { hiddenOnly = false; }, true);

function closeHiddenToast() {
  clearTimeout(hiddenToastTimer);
  document.getElementById("hidden-toast").hidden = true;
  undoHidden = null;
}
function showHiddenToast() {
  const toast = document.getElementById("hidden-toast");
  clearTimeout(hiddenToastTimer);
  toast.innerHTML = '<span>' + (hiddenStorageFailed ? "Hidden for this visit only — browser storage unavailable" : "Hidden") +
    ' · </span><button type="button" id="hidden-undo">Undo</button>';
  toast.hidden = false;
  const schedule = () => {
    clearTimeout(hiddenToastTimer);
    hiddenToastTimer = setTimeout(() => closeHiddenToast(), hiddenStorageFailed ? 15000 : 7000);
  };
  toast.onmouseenter = () => clearTimeout(hiddenToastTimer);
  toast.onmouseleave = schedule;
  toast.onfocusin = () => clearTimeout(hiddenToastTimer);
  toast.onfocusout = schedule;
  schedule();
}
function setJobHidden(j, hidden) {
  const id = String(j.id);
  if (hidden) hiddenOverrides[id] = { hidden: true };
  else if (j.hidden === true) hiddenOverrides[id] = { hidden: false };
  else delete hiddenOverrides[id];
  saveHidden();
}
function refreshHiddenViews() {
  renderSubtitle();
  renderFamilies();
  renderSeg();
  renderLocationFilters();
  renderAll();
  const modal = document.getElementById("job-modal");
  const slot = document.getElementById("modal-star-slot");
  if (!modal.hidden && slot) {
    const j = JOBS.find(x => String(x.id) === slot.dataset.jobId);
    if (j && isHidden(j) !== hiddenOnly) closeModal();
    else syncModalStar();
  }
}
function hideJob(id) {
  const j = JOBS.find(x => String(x.id) === String(id));
  if (!j) return;
  loadHidden();
  const key = String(j.id);
  const previous = hiddenOverrides[key] ? { ...hiddenOverrides[key] } : null;
  const cards = Array.from(document.querySelectorAll(".job-card"));
  const index = cards.findIndex(c => c.dataset.jobId === key);
  closeModal();
  setJobHidden(j, true);
  refreshHiddenViews();
  undoHidden = { id: key, previous: previous };
  const remaining = Array.from(document.querySelectorAll(".job-card"));
  const next = remaining[Math.min(Math.max(index, 0), remaining.length - 1)];
  (next || document.getElementById("hidden-btn")).focus({ preventScroll: true });
  showHiddenToast();
}
function restoreJob(id) {
  const j = JOBS.find(x => String(x.id) === String(id));
  if (!j) return;
  loadHidden();
  setJobHidden(j, false);
  if (undoHidden && undoHidden.id === String(j.id)) closeHiddenToast();
  refreshHiddenViews();
  const restore = document.querySelector("#all-grid [data-restore-id]");
  if (hiddenOnly) (restore || document.getElementById("hidden-btn")).focus({ preventScroll: true });
}
document.getElementById("hidden-toast").addEventListener("click", e => {
  if (!e.target.closest("#hidden-undo") || !undoHidden) return;
  const undo = undoHidden;
  loadHidden();
  if (undo.previous) hiddenOverrides[undo.id] = undo.previous;
  else delete hiddenOverrides[undo.id];
  saveHidden();
  closeHiddenToast();
  refreshHiddenViews();
  const target = Array.from(document.querySelectorAll(".job-card")).find(c => c.dataset.jobId === undo.id);
  (target || document.getElementById("hidden-btn")).focus({ preventScroll: true });
});

function getFiltered() {
  const minMatch = Number(document.getElementById("min-match").value);
  const minPay = Number(document.getElementById("min-pay").value);
  const state = document.getElementById("state-filter").value;
  const source = document.getElementById("source-filter").value;
  const status = document.getElementById("status-filter").value;
  const fortune = document.getElementById("fortune-filter").value;
  const q = document.getElementById("search-input").value.trim().toLowerCase();
  const sortBy = document.getElementById("sort-by").value;

  let list = JOBS.filter(j => {
    if (isHidden(j)) return false;
    if (noMoveOnly && !noMoveNeeded(j)) return false;
    if (twoDaysOnly && !j.twoDaysOrFewer) return false;
    if (starredOnly && !isStarred(j)) return false;
    if (newOnly && !isNew(j)) return false;
    if (wmCompOnly && !j.walmartCompetitor) return false;
    if (krogerOnly && !/kroger|84\.51/i.test(j.company)) return false;
    if (vpOnly && !j.vpPlus) return false;
    if (beatsOnly && !j.beatsWalmart) return false;
    if (workFilter !== "All" && j.workType !== workFilter) return false;
    if (familyFilter !== "All" && j.family !== familyFilter) return false;
    if (j.matchScore < minMatch) return false;
    if ((j.payHigh || 0) < minPay) return false;
    if (state !== "All" && !jobStates(j).includes(state)) return false;
    if (source !== "All" && (j.source || "Company careers") !== source) return false;
    if (status !== "All" && (j.applicationStatus || "Not applied") !== status) return false;
    if (fortune === "500" && j.fortuneList !== "Fortune 500") return false;
    if (q) {
      const hay = [j.company, j.title, j.location, j.family, j.why, j.source || "", j.internalTag || ""].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sortBy === "starred") list.sort((a, b) => Number(isStarred(b)) - Number(isStarred(a)) || a.rank - b.rank);
  else if (sortBy === "match") list.sort((a, b) => b.matchScore - a.matchScore || a.rank - b.rank);
  else if (sortBy === "pay") list.sort((a, b) => (b.payHigh || 0) - (a.payHigh || 0) || a.rank - b.rank);
  else if (sortBy === "fresh") list.sort((a, b) => (a.daysSincePosted ?? 999) - (b.daysSincePosted ?? 999) || a.rank - b.rank);
  else list.sort((a, b) => b.matchScore - a.matchScore || a.rank - b.rank);

  return list;
}

function renderAll() {
  updateChipButtons();
  const list = hiddenOnly
    ? JOBS.filter(isHidden).sort((a, b) => b.matchScore - a.matchScore || a.rank - b.rank)
    : getFiltered();
  const sortBy = document.getElementById("sort-by").value;
  const isDefault = !hiddenOnly && !twoDaysOnly && !noMoveOnly && !starredOnly && !newOnly && !wmCompOnly && !krogerOnly && !vpOnly && !beatsOnly && workFilter === "All" && familyFilter === "All" &&
    document.getElementById("min-match").value === "0" &&
    document.getElementById("min-pay").value === "0" &&
    document.getElementById("state-filter").value === "All" &&
    document.getElementById("source-filter").value === "All" &&
    document.getElementById("status-filter").value === "All" &&
    document.getElementById("fortune-filter").value === "All" &&
    !document.getElementById("search-input").value.trim() &&
    sortBy === "rank";

  document.getElementById("count-cap").textContent = (hiddenOnly ? "Showing " + list.length + " hidden roles" : "Showing " + list.length + " of " + visibleJobs().length + " roles");

  const top8Wrap = document.getElementById("top8-wrap");
  const top8Grid = document.getElementById("top8-grid");
  top8Grid.innerHTML = "";
  const allGrid = document.getElementById("all-grid");
  const allHeading = document.getElementById("all-heading");
  const allCount = document.getElementById("all-count");

  if (isDefault) {
    const top8 = list.slice(0, 8);
    const rest = list.slice(8);
    top8Wrap.hidden = false;
    top8Grid.innerHTML = top8.map(j => renderCard(j, true)).join("");
    allHeading.textContent = "All Other Ranked Roles";
    allCount.textContent = rest.length + " roles" + (list.length === JOBS.length ? " (#9–#" + list.length + ")" : "");
    allGrid.innerHTML = rest.map(j => renderCard(j, false)).join("");
  } else if (hiddenOnly) {
    top8Wrap.hidden = true;
    allHeading.textContent = "Hidden Roles";
    allCount.textContent = list.length + " role" + (list.length === 1 ? "" : "s");
    allGrid.innerHTML = list.length ? list.map(j => renderCard(j, false)).join("") : '<div class="empty-state">No hidden roles.</div>';
  } else {
    top8Wrap.hidden = true;
    allHeading.textContent = noMoveOnly ? (twoDaysOnly ? "Works for Me: 2 Days or Fewer" : "Works for Me") : starredOnly ? "Starred Roles" : newOnly ? "New This Week" : krogerOnly ? "Kroger Roles" : (wmCompOnly ? "Walmart Competitors" : (familyFilter === "All" ? "Matching Roles" : familyFilter));
    allCount.textContent = list.length + " role" + (list.length === 1 ? "" : "s");
    allGrid.innerHTML = list.length
      ? (() => { const topIds = new Set(visibleJobs().slice().sort((a, b) => b.matchScore - a.matchScore || a.rank - b.rank).slice(0, 8).map(j => j.id)); return list.map(j => renderCard(j, topIds.has(j.id))).join(""); })()
      : '<div class="empty-state">No roles match those filters. Try clearing one or tapping Reset.</div>';
  }
}

document.addEventListener("click", e => {
  const hide = e.target.closest("[data-hide-id]");
  const restore = e.target.closest("[data-restore-id]");
  if (hide || restore) {
    e.preventDefault();
    e.stopPropagation();
    if (hide) hideJob(hide.dataset.hideId);
    else restoreJob(restore.dataset.restoreId);
    return;
  }
  const star = e.target.closest(".star-toggle");
  if (star) {
    e.preventDefault();
    e.stopPropagation();
    toggleStar(star.dataset.starId, star.classList.contains("modal-star"));
    return;
  }
  const card = e.target.closest(".job-card");
  if (!card) return;
  const job = JOBS.find(j => String(j.id) === card.dataset.jobId);
  if (job) openModal(job);
});

document.getElementById("filters-toggle").addEventListener("click", () => {
  const panel = document.getElementById("filters-panel");
  panel.hidden = !panel.hidden;
  document.getElementById("filters-toggle").setAttribute("aria-expanded", String(!panel.hidden));
});

["min-match", "min-pay", "state-filter", "source-filter", "status-filter", "fortune-filter", "sort-by"].forEach(id => {
  document.getElementById(id).addEventListener("change", renderAll);
});
document.getElementById("search-input").addEventListener("input", renderAll);
document.getElementById("reset-btn").addEventListener("click", () => {
  workFilter = "All";
  familyFilter = "All";
  wmCompOnly = false;
  krogerOnly = false;
  vpOnly = false;
  beatsOnly = false;
  starredOnly = false;
  newOnly = false;
  noMoveOnly = false;
  twoDaysOnly = false;
  hiddenOnly = false;
  updateChipButtons();
  document.getElementById("min-match").value = "0";
  document.getElementById("min-pay").value = "0";
  document.getElementById("state-filter").value = "All";
  document.getElementById("source-filter").value = "All";
  document.getElementById("status-filter").value = "All";
  document.getElementById("fortune-filter").value = "All";
  document.getElementById("sort-by").value = "rank";
  document.getElementById("search-input").value = "";
  renderSeg();
  renderFamilies();
  renderAll();
});

document.getElementById("sort-by").value = "rank";
window.addEventListener("storage", e => {
  if (e.key === HIDDEN_STORAGE_KEY || e.key === null) {
    loadHidden();
    refreshHiddenViews();
  }
  if (e.key === STAR_STORAGE_KEY || e.key === null) {
    loadStars();
    syncModalStar();
    renderAll();
  }
});
window.addEventListener("pageshow", () => {
  loadStars();
  loadHidden();
  refreshHiddenViews();
  document.getElementById("sort-by").value = "rank";
  renderAll();
});

renderSeg();
renderAll();
