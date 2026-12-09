(function () {
  "use strict";
  var C = window.SITE_CONFIG, STOPS = window.STOPS;
  var $ = function (id) { return document.getElementById(id); };
  var YEAR_COLORS = { 2024: "#2f6f72", 2025: "#c96f5d", 2026: "#8a5f9a" };
  var FALLBACK_COLORS = ["#2f6f72", "#c96f5d", "#8a5f9a", "#b28a46"];

  /* ---------- text from config ---------- */
  var years = Array.from(new Set([].concat.apply([], STOPS.map(function (s) { return s.years; })))).sort();
  function inYear(s, y) { return y === "all" || s.years.indexOf(+y) >= 0; }
  var states = new Set(STOPS.map(function (s) { return s.state; }));
  var photoTotal = STOPS.reduce(function (n, s) { return n + s.photos.length; }, 0);
  document.title = C.TITLE;
  $("title").textContent = C.TITLE;
  $("subtitle").textContent = C.SUBTITLE;
  $("eyebrow").textContent = C.EYEBROW + " \u00b7 " + years[0] + "\u2013" + years[years.length - 1];
  $("foot-main").textContent = C.FOOTER;
  $("foot-small").textContent = C.FOOTER_SMALL;
  function stat(n, label) { return "<span><b>" + n + "</b>" + label + "</span>"; }
  $("stats").innerHTML = [stat(STOPS.length, STOPS.length === 1 ? "stop" : "stops"), stat(states.size, states.size === 1 ? "state" : "states"), stat(photoTotal, "photos")].join('<span class="sep">\u2022</span>');

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function src(s, p) { return "photos/" + s.id + "/" + p.f; }
  function thumb(s, p) { return "photos/" + s.id + "/thumbs/" + p.f; }
  function glyph(s) { return s.kind === "family" ? "\u2665" : (s.kind === "national" || s.kind === "state") ? "\u2605" : "\u2022"; }
  function pinClass(s) { return s.kind === "national" ? "gold" : s.kind === "family" ? "rose" : "teal"; }

  /* ---------- state ---------- */
  var year = "all", selected = STOPS[0], map = null, markers = {}, lineLayer = null, markerLayer = null;

  /* ---------- tabs ---------- */
  var tabsEl = $("tabs");
  ["all"].concat(years).forEach(function (y) {
    var b = document.createElement("button");
    b.className = "tab" + (y === "all" ? " on" : ""); b.type = "button"; b.setAttribute("role", "tab");
    b.textContent = y === "all" ? "All years" : y; b.dataset.y = y;
    b.addEventListener("click", function () { setYear(y); });
    tabsEl.appendChild(b);
  });

  /* ---------- list ---------- */
  var listEl = $("list");
  function renderList() {
    listEl.innerHTML = "";
    STOPS.forEach(function (s) {
      if (!inYear(s, year)) return;
      var li = document.createElement("li"); li.dataset.id = s.id; if (s === selected) li.className = "on";
      li.innerHTML = '<button type="button"><span class="num">' + String(s.n).padStart(2, "0") + '</span><span><span class="nm">' + esc(s.name) +
        '</span><span class="sub">' + esc(s.state) + " \u00b7 " + esc(s.dates) + '</span></span><span class="cnt" aria-hidden="true">\u2022</span></button>';
      li.firstChild.addEventListener("click", function () { select(s, { fly: true, scroll: true }); });
      listEl.appendChild(li);
    });
  }
  function markList() {
    Array.prototype.forEach.call(listEl.children, function (li) { li.classList.toggle("on", li.dataset.id === selected.id); });
    var on = listEl.querySelector("li.on");
    if (on && getComputedStyle($("side")).position === "sticky") {
      var box = listEl, t = on.offsetTop - box.offsetTop - box.clientHeight / 2 + on.clientHeight / 2;
      box.scrollTo({ top: Math.max(0, t), behavior: "smooth" });
    }
  }

  /* ---------- card ---------- */
  var cardEl = $("card"), expanded = false;
  var MAX_THUMBS = 11;
  function thumbBtn(s, i) {
    return '<button class="thumb" type="button" data-i="' + i + '" aria-label="Open photo ' + (i + 1) + '"><img loading="lazy" decoding="async" src="' + thumb(s, s.photos[i]) + '" alt=""></button>';
  }
  function renderCard() {
    var s = selected, n = s.photos.length, cover = s.photos[0];
    var grouped = s.visits && s.visits.length > 1;
    var showAll = expanded || n <= MAX_THUMBS + 1;
    var th = "", shown = 1;
    if (!grouped) {
      var show = showAll ? n : MAX_THUMBS;
      for (var i = 1; i < show; i++) th += thumbBtn(s, i);
      shown = show;
    } else {
      var budget = showAll ? n : MAX_THUMBS;
      s.visits.forEach(function (v) {
        var items = "";
        for (var i = v.start; i < v.start + v.count; i++) {
          if (i === 0) continue;            // cover is shown in the polaroid
          if (shown >= budget) break;
          items += thumbBtn(s, i); shown++;
        }
        var hidden = v.start + v.count - Math.max(v.start, 1) - (items.match(/data-i=/g) || []).length;
        th += '<div class="vgroup' + (items ? '' : ' novgrid') + '"><p class="vlabel"><b>' + esc(v.dates_text) + '</b>' + (v.label ? ' <span>' + esc(v.label) + '</span>' : '') + ' <em>' + v.count + (v.count === 1 ? " photo" : " photos") + '</em>' + '</p>' + (items ? '<div class="vgrid">' + items + '</div>' : '') + '</div>';
      });
    }
    if (shown < n) th += '<button class="thumb more" type="button" data-more="1">+' + (n - shown) + " more</button>";
    var vlist = grouped ? '<ul class="visits">' + s.visits.map(function (v) { return '<li><b>' + esc(v.dates_text) + '</b>' + (v.label ? ' \u00b7 ' + esc(v.label) : '') + '</li>'; }).join("") + '</ul>' : "";
    cardEl.innerHTML =
      '<button class="pola" type="button" id="cover-btn" aria-label="View larger"><img decoding="async" src="' + src(s, cover) + '" alt="' + esc(s.name) + '"><span class="badge">1 / ' + n + '</span><span class="cap">' + esc(grouped ? s.visits[0].dates_text : s.dates) + '</span></button>' +
      '<div class="thumbs' + (grouped ? " grouped" : "") + '">' + th + '</div>' +
      '<div class="info"><div class="meta"><span class="pill ' + esc(s.kind) + '">' + esc(s.tag) + '</span><span class="dates">' + esc(s.dates) + '</span></div>' +
      '<h2>' + esc(s.name) + '</h2><p class="state">' + esc(s.state) + '</p>' + vlist + '<p class="note">' + esc(s.note) + '</p>' +
      '<button class="btn" type="button" id="open-btn">View larger \u00b7 ' + n + (n === 1 ? " photo" : " photos") + ' \u2197</button></div>';
    $("cover-btn").onclick = $("open-btn").onclick = function () { openLB(0); };
    Array.prototype.forEach.call(cardEl.querySelectorAll(".thumb[data-i]"), function (b) { b.onclick = function () { openLB(+b.dataset.i); }; });
    var more = cardEl.querySelector(".thumb.more");
    if (more) more.onclick = function () { expanded = true; renderCard(); };
  }

  /* ---------- map ---------- */
  function initMap() {
    if (!window.L) { $("map").innerHTML = '<p style="padding:40px;text-align:center;font-family:sans-serif;color:#6d7773">The map could not load. The stop list and photos still work.</p>'; return; }
    map = L.map("map", { zoomControl: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, worldCopyJump: false, minZoom: 3 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    markerLayer = L.layerGroup().addTo(map); lineLayer = L.layerGroup().addTo(map);
    map.on("click", function () { if (!map.scrollWheelZoom.enabled()) map.scrollWheelZoom.enable(); });
    map.on("mouseout", function () { map.scrollWheelZoom.disable(); });
    drawMap(true);
  }
  function drawMap(fit) {
    if (!map) return;
    markerLayer.clearLayers(); lineLayer.clearLayers(); markers = {};
    var vis = STOPS.filter(function (s) { return inYear(s, year); }), pts = [];
    years.forEach(function (y, yi) {
      // route for a year: every visit made that year, in date order (a stop visited more than once appears each time)
      var ev = [];
      vis.forEach(function (s) {
        var vs = (s.visits && s.visits.length) ? s.visits : [{ year: s.years[0], first: s.first }];
        vs.forEach(function (v, k) { if (v.year === y) ev.push({ s: s, t: v.first }); });
      });
      ev.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
      var line = [];
      ev.forEach(function (e) { var last = line[line.length - 1]; if (!last || last[0] !== e.s.lat || last[1] !== e.s.lng) line.push([e.s.lat, e.s.lng]); });
      if (line.length > 1) L.polyline(line, { color: YEAR_COLORS[y] || FALLBACK_COLORS[yi % 4], weight: 3.5, opacity: .85, dashArray: "9 9", interactive: false }).addTo(lineLayer);
    });
    vis.forEach(function (s) {
      var icon = L.divIcon({ className: "pin-wrap", html: '<div class="pin ' + pinClass(s) + '" data-id="' + s.id + '"><i></i><b>' + glyph(s) + "</b></div>", iconSize: [34, 40], iconAnchor: [17, 38] });
      var m = L.marker([s.lat, s.lng], { icon: icon, title: s.name, keyboard: true, riseOnHover: true }).addTo(markerLayer);
      m.bindTooltip(s.name, { direction: "top", offset: [0, -38], className: "nm" });
      m.on("click", function () { select(s, { fly: false, scroll: window.innerWidth <= 1020 }); });
      markers[s.id] = m; pts.push([s.lat, s.lng]);
    });
    if (fit && pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.22), { maxZoom: 7, animate: false });
    markSel();
  }
  function markSel() {
    Array.prototype.forEach.call(document.querySelectorAll(".pin"), function (p) { p.classList.toggle("sel", p.dataset.id === selected.id); });
    Object.keys(markers).forEach(function (id) { markers[id].setZIndexOffset(id === selected.id ? 1000 : 0); });
  }

  /* ---------- actions ---------- */
  function select(s, o) {
    o = o || {};
    if (s !== selected) expanded = false;
    selected = s; renderCard(); markList(); markSel();
    if (map && o.fly) map.flyTo([s.lat, s.lng], Math.max(map.getZoom(), 7), { duration: .8 });
    if (o.scroll) cardEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function setYear(y) {
    year = y;
    Array.prototype.forEach.call(tabsEl.children, function (b) { b.classList.toggle("on", b.dataset.y == String(y)); });
    var vis = STOPS.filter(function (s) { return inYear(s, y); });
    if (vis.indexOf(selected) < 0) { selected = vis[0]; expanded = false; renderCard(); }
    renderList(); drawMap(true); markList();
  }

  /* ---------- lightbox ---------- */
  var lb = $("lb"), lbImg = $("lb-img"), lbIdx = 0, lastFocus = null, tx = null;
  function showLB(i, anim) {
    var s = selected, n = s.photos.length; lbIdx = (i + n) % n;
    var p = s.photos[lbIdx], url = src(s, p);
    var apply = function () {
      lbImg.src = url; lbImg.alt = s.name + " photo " + (lbIdx + 1); $("lb-bg").style.backgroundImage = 'url("' + thumb(s, p) + '")';
      var vv = (s.visits && s.visits.length > 1) ? s.visits[p.visit || 0] : null;
      $("lb-name").textContent = s.name + (vv ? " \u00b7 " + vv.dates_text : ""); $("lb-count").textContent = (lbIdx + 1) + " of " + n;
      lbImg.classList.remove("fade");
    };
    if (anim) { lbImg.classList.add("fade"); setTimeout(apply, 120); } else apply();
    [1, -1].forEach(function (d) { var q = s.photos[(lbIdx + d + n) % n]; new Image().src = src(s, q); });
    $("lb-prev").style.display = $("lb-next").style.display = n > 1 ? "" : "none";
  }
  function openLB(i) { lastFocus = document.activeElement; lb.hidden = false; document.body.classList.add("noscroll"); showLB(i, false); $("lb-close").focus(); }
  function closeLB() { lb.hidden = true; document.body.classList.remove("noscroll"); lbImg.removeAttribute("src"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $("lb-close").onclick = closeLB;
  $("lb-prev").onclick = function (e) { e.stopPropagation(); showLB(lbIdx - 1, true); };
  $("lb-next").onclick = function (e) { e.stopPropagation(); showLB(lbIdx + 1, true); };
  lb.addEventListener("click", function (e) { if (e.target === lb || e.target.id === "lb-bg") closeLB(); });
  document.addEventListener("keydown", function (e) {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLB(); else if (e.key === "ArrowLeft") showLB(lbIdx - 1, true); else if (e.key === "ArrowRight") showLB(lbIdx + 1, true);
  });
  lb.addEventListener("touchstart", function (e) { tx = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  lb.addEventListener("touchend", function (e) {
    if (!tx) return; var t = e.changedTouches[0], dx = t.clientX - tx.x, dy = t.clientY - tx.y; tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) showLB(lbIdx + (dx < 0 ? 1 : -1), true);
  }, { passive: true });

  /* ---------- go ---------- */
  renderList(); renderCard(); initMap(); markList();
})();
