const $ = (id) => document.getElementById(id),
  paths = {
    weight: "M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM7 8q5-4 10 0l-2 4H9zM12 12l1-3",
    height: "M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3",
    baby: "M4 10a8.2 8.2 0 0 1 16 0c3 .3 3 5 0 5a8.5 8.5 0 0 1-16 0c-3 0-3-5 0-5M9 12v.4m6-.4v.4m-5 3.1q2 2 4 0M12 4c-5 3 2 6 2 2",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3h.01",
    down: "m6 9 6 6 6-6",
    plus: "M12 4v16M4 12h16",
    minus: "M4 12h16",
    close: "m5 5 14 14M19 5 5 19",
    calendar: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18",
    scale:
      "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
    expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
    shrink: "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6",
    download: "M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4",
    edit: "M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4",
    lock: "M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V8a5 5 0 0 1 10 0v2m-5 5v2",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-10 4v-5m0-4v.2",
  }
const icon = (k) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>'
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)))
const day = 86400000,
  iso = (t) => new Date(t).toISOString().slice(0, 10),
  today = () => iso(Date.now() - new Date().getTimezoneOffset() * 60000)
const labels = ["Weight", "Height", "Head"],
  units = ["kg", "cm", "cm"],
  colors = ["#007957", "#d46993", "#4bb198", "#9364c5", "#4595db", "#f3954d"],
  names = ["Measurements", "5th", "25th", "50th", "75th", "95th"]
const storageKey = "developmental-calendar.growth.v1"
function emptyProfile() {
  return { dob: "", name: "", sex: "", rows: [] }
}
let db = emptyProfile(),
  temporary = false,
  calendarBirth = ""
try {
  const stored = JSON.parse(localStorage.getItem(storageKey))
  if (
    stored &&
    ["girls", "boys"].includes(stored.sex) &&
    typeof stored.name === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(stored.dob) &&
    Number.isFinite(Date.parse(stored.dob)) &&
    iso(Date.parse(stored.dob)) === stored.dob &&
    Array.isArray(stored.rows) &&
    stored.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        Number.isInteger(row[0]) &&
        row[0] >= 0 &&
        row[0] <= 1827 &&
        row.slice(1).every((value) => value === null || (Number.isFinite(value) && value > 0)),
    )
  )
    db = stored
  calendarBirth = localStorage.getItem("developmental-calendar.birthDate") || ""
} catch {
  temporary = true
}
let metric = 0,
  left = 0,
  span = 30,
  range = 0,
  limits = null,
  selected = null,
  hidden = new Set(),
  points = [],
  timer
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)),
  date = (d) => iso(Date.parse(db.dob) + Math.round(d) * day),
  diff = (t) => Math.round((Date.parse(t) - Date.parse(db.dob)) / day)
const fmt = (d) =>
  new Date(date(d)).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
const age = (d) =>
  Math.floor(d / 7) +
  " week" +
  (Math.floor(d / 7) == 1 ? "" : "s") +
  " " +
  (d % 7) +
  " day" +
  (d % 7 == 1 ? "" : "s")
const val = (v, m = metric) => (v == null ? "–" : v.toFixed(m ? 1 : 3))
// WHO LMS z-score followed by the normal CDF approximation (Abramowitz and Stegun 26.2.17).
function pct(r, m = metric) {
  let v = r[m + 1],
    row = WHO[db.sex][m][r[0]]
  if (!row || v == null) return "–"
  let [l, median, s] = row,
    z = l ? ((v / median) ** l - 1) / (l * s) : Math.log(v / median) / s
  let a = Math.abs(z),
    t = 1 / (1 + 0.2316419 * a),
    p =
      0.39894228 *
      Math.exp((-a * a) / 2) *
      t *
      (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  let rank = 100 * (z < 0 ? p : 1 - p)
  return rank < 1 ? "&lt;1%" : rank > 99 ? "&gt;99%" : Math.round(rank) + "%"
}
function toast(s) {
  $("toast").textContent = s
  $("toast").hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($("toast").hidden = true), 3800)
}
function save() {
  db.rows.sort((a, b) => a[0] - b[0])
  try {
    localStorage.setItem(storageKey, JSON.stringify(db))
    temporary = false
  } catch {
    temporary = true
  }
  if (temporary) toast("Storage unavailable. Export before closing.")
  $("modal").close()
  start()
}
function table() {
  $("name").textContent = db.name || "Baby profile"
  $("export").disabled = !db.rows.length
  $("entries").innerHTML =
    db.rows
      .slice()
      .reverse()
      .map(
        (r) =>
          '<tr data-id="' +
          r[0] +
          '"><td>' +
          fmt(r[0]) +
          "<small>" +
          age(r[0]) +
          "</small></td>" +
          labels
            .map((_, m) => "<td>" + val(r[m + 1], m) + "<small>" + pct(r, m) + "</small></td>")
            .join("") +
          '<td><button aria-label="Edit ' +
          fmt(r[0]) +
          '">' +
          icon("edit") +
          "</button></td></tr>",
      )
      .join("") ||
    '<tr><td colspan="5" style="text-align:center;padding:30px">No measurements yet</td></tr>'
  $("entries")
    .querySelectorAll("tr[data-id]")
    .forEach(
      (tr) =>
        (tr.onclick = (e) => {
          let r = db.rows.find((x) => x[0] == +tr.dataset.id)
          if (e.target.closest("button") || !r[metric + 1]) return measure(r)
          hidden.delete(0)
          legend()
          selected = r[0]
          limits = null
          if (selected < left || selected > left + span) {
            left = clamp(selected - span / 2, 0, 1827 - span)
            range = -1
          }
          draw()
          $("card").scrollIntoView({ behavior: "smooth", block: "center" })
        }),
    )
  document.querySelector("footer span").lastChild.textContent = temporary
    ? "Temporary session only"
    : "Saved in this browser only"
}
function legend() {
  $("legend").innerHTML = names
    .map(
      (n, k) =>
        (k == 1 ? "<i></i><span>Percentiles</span>" : "") +
        '<button title="Toggle ' +
        n +
        (k ? " percentile" : "") +
        '" aria-pressed="' +
        !hidden.has(k) +
        '" class="' +
        (hidden.has(k) ? "off" : "") +
        '"><b style="--c:' +
        colors[k] +
        '"></b>' +
        n +
        "</button>",
    )
    .join("")
  $("legend")
    .querySelectorAll("button")
    .forEach(
      (b, k) =>
        (b.onclick = () => {
          hidden.has(k) ? hidden.delete(k) : hidden.add(k)
          selected = null
          legend()
          draw()
        }),
    )
}
function start() {
  $("welcome").hidden = !!db.dob
  $("tracker").hidden = !db.dob
  table()
  if (!db.dob) return
  hidden.clear()
  legend()
  preset(4)
}
function preset(i) {
  let last = db.rows.at(-1)?.[0] || 0
  span =
    i == 4
      ? Math.min(1827, Math.max(28, Math.ceil((last * 1.13) / 7) * 7))
      : [30, 91.3125, 182.625, 365.25][i]
  left = i == 4 ? 0 : clamp(last - span + Math.round(span * 0.05), 0, 1827 - span)
  range = i
  limits = null
  selected = null
  draw()
}
function draw() {
  if (!db.dob) return
  let w = $("plot").clientWidth,
    h = $("plot").clientHeight,
    small = w < 520
  if (!w || !h) return
  let x0 = small ? 35 : 50,
    x1 = w - (small ? 15 : 25),
    y0 = 16,
    y1 = h - 32,
    end = left + span
  let X = (d) => x0 + ((d - left) / span) * (x1 - x0),
    data = WHO[db.sex][metric],
    series = db.rows.filter((r) => r[metric + 1] != null),
    visible = series.filter((r) => r[0] >= left && r[0] <= end)
  let values = visible.map((r) => r[metric + 1])
  for (let d = Math.floor(left); d <= Math.min(data.length - 1, Math.ceil(end)); d++)
    for (let k = 1; k <= 5; k++) if (!hidden.has(k)) values.push(data[d][k + 2])
  if (!values.length) values.push(data[Math.floor(left)][5], data[Math.ceil(end)][5])
  let lo = Math.min(...values),
    hi = Math.max(...values),
    pad = Math.max((hi - lo) * 0.09, metric ? 0.5 : 0.15)
  let raw = (hi - lo + pad * 2) / 7,
    base = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].find((v) => v * base >= raw) * base
  let min = Math.max(0, Math.floor((lo - pad) / step) * step),
    max = Math.ceil((hi + pad) / step) * step
  if (limits) {
    ;[min, max] = limits
    step = (max - min) / 5
  }
  const Y = (v) => y1 - ((v - min) / (max - min)) * (y1 - y0)
  draw.view = { min, max, width: x1 - x0, height: y1 - y0, x0 }
  $("unit").textContent = labels[metric] + " (" + units[metric] + ")"
  $("scale").lastChild.textContent = limits ? "Set scale" : "Auto scale"
  $("scale").classList.toggle("active", !!limits)
  ;[...$("tabs").children].forEach((b, i) => active(b, i == metric))
  ;[...$("ranges").children].forEach((b, i) => active(b, i == range))
  active($("custom"), range == -1)
  $("minus").disabled = span >= 1827
  $("plus").disabled = span <= 2
  let out =
    '<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#129d79" stop-opacity=".15"/><stop offset="1" stop-color="#129d79" stop-opacity=".015"/></linearGradient><clipPath id="box"><rect x="' +
    x0 +
    '" y="' +
    y0 +
    '" width="' +
    (x1 - x0) +
    '" height="' +
    (y1 - y0) +
    '"/></clipPath></defs>'
  const line = (x, y, u, v, c = "#e3e8ee") =>
    '<path d="M' + x + " " + y + "L" + u + " " + v + '" stroke="' + c + '"/>'
  const txt = (x, y, s, anchor = "middle", cls = "") =>
    '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" class="' + cls + '">' + s + "</text>"
  for (let n = 0; n <= 12; n++) {
    let v = min + n * step
    if (v > max + 1e-7) break
    out += line(x0, Y(v), x1, Y(v)) + txt(x0 - 10, Y(v) + 4, +v.toFixed(3), "end")
  }
  let period = span <= 14 ? 1 : span <= 84 ? 7 : 30.4375,
    unit = period == 1 ? "days" : period == 7 ? "weeks" : "months"
  let tick =
    [1, 2, 3, 4, 6, 8, 10, 12, 15, 20, 30].find((n) => span / period / n <= (small ? 5 : 10)) || 30
  for (let n = Math.ceil(left / period / tick) * tick; n * period <= end + 0.001; n += tick) {
    let x = X(n * period)
    out += line(x, y0, x, y1) + txt(x, y1 + 22, n)
  }
  $("axis").textContent = "Age in " + unit + (range === -1 ? " · " + fmt(left) + " – " + fmt(end) : "")
  out += '<g clip-path="url(#box)">'
  for (let k = 5; k >= 1; k--) {
    if (hidden.has(k)) continue
    let path = ""
    for (let d = Math.floor(left); d <= Math.min(data.length - 1, Math.ceil(end)); d++)
      path += (path ? "L" : "M") + X(d).toFixed(2) + " " + Y(data[d][k + 2]).toFixed(2)
    out +=
      '<path d="' +
      path +
      '" fill="none" stroke="' +
      colors[k] +
      '" stroke-width="2" stroke-dasharray="7 6" stroke-linecap="round"/>'
  }
  if (series.length && !hidden.has(0)) {
    let path = series.map((r, i) => (i ? "L" : "M") + X(r[0]) + " " + Y(r[metric + 1])).join("")
    out +=
      '<path d="' +
      path +
      "L" +
      X(series.at(-1)[0]) +
      " " +
      y1 +
      "L" +
      X(series[0][0]) +
      " " +
      y1 +
      'Z" fill="url(#fill)"/><path d="' +
      path +
      '" stroke="' +
      colors[0] +
      '" fill="none" stroke-width="3.8" stroke-linejoin="round"/>'
  }
  out += "</g>"
  points = []
  let hit
  for (let r of visible) {
    let x = X(r[0]),
      y = Y(r[metric + 1])
    if (hidden.has(0) || y < y0 - 0.01 || y > y1 + 0.01) continue
    let on = r[0] === selected,
      last = r === series.at(-1)
    points.push({ x, y, r })
    if (on) hit = points.at(-1)
    if (on || last) out += '<circle cx="' + x + '" cy="' + y + '" r="13" fill="#00835a26"/>'
    out +=
      '<g tabindex="0" role="button" aria-label="' +
      fmt(r[0]) +
      " " +
      val(r[metric + 1]) +
      " " +
      units[metric] +
      '" data-day="' +
      r[0] +
      '" style="cursor:pointer"><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="12" fill="transparent"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="6.5" fill="white" stroke="' +
      colors[0] +
      '" stroke-width="3.5"/></g>'
    if (
      last &&
      selected == null &&
      !points.slice(0, -1).some((p) => x - p.x < 85 && Math.abs(y - p.y) < 60)
    ) {
      let cx = clamp(x, x0 + 32, w - 46),
        ty = y < 53 ? y + 18 : y - 46
      out +=
        '<rect x="' +
        (cx - 44) +
        '" y="' +
        ty +
        '" width="88" height="29" rx="8" fill="' +
        colors[0] +
        '"/>' +
        txt(cx, ty + 19, val(r[metric + 1]) + " " + units[metric], "middle", "tag")
    }
  }
  $("graph").innerHTML = out
  let tip = $("tip")
  tip.hidden = !hit
  if (hit) {
    let { x, y, r } = hit
    tip.innerHTML =
      '<div class="row"><strong>' +
      val(r[metric + 1]) +
      " " +
      units[metric] +
      '</strong><button aria-label="Dismiss">' +
      icon("close") +
      "</button></div>" +
      fmt(r[0]) +
      "<small>" +
      age(r[0]) +
      '</small><div class="row"><b>' +
      pct(r) +
      " rank</b><button>Edit</button></div>"
    tip.style.left = clamp(x + (x < w / 2 ? 16 : -tip.offsetWidth - 16), 0, w - tip.offsetWidth) + "px"
    tip.style.top = clamp(y - 68, 0, h - tip.offsetHeight) + "px"
    tip.querySelector("button").onclick = () => {
      selected = null
      draw()
    }
    tip.querySelector("div:last-child button").onclick = () => measure(r)
  }
  document
    .querySelectorAll("tr[data-id]")
    .forEach((tr) => tr.classList.toggle("selected", +tr.dataset.id === selected))
}
function active(b, v) {
  b.classList.toggle("active", v)
  b.setAttribute("aria-pressed", v)
}
let touches = new Map(),
  initial,
  frame
const plot = $("plot")
function redraw() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(draw)
}
// Chart coordinates are days since birth, including fractional days during a gesture.
function view(l, s) {
  span = clamp(s, 2, 1827)
  left = clamp(l, 0, 1827 - span)
  selected = null
  range = -1
  redraw()
}
function zoom(f, anchor = selected == null ? 0.5 : clamp((selected - left) / span, 0, 1)) {
  let s = clamp(span * f, 2, 1827)
  view(left + (span - s) * anchor, s)
}
function local(e) {
  let b = plot.getBoundingClientRect()
  return { x: e.clientX - b.left, y: e.clientY - b.top }
}
function gesture() {
  let [a, b] = touches.values()
  return b
    ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
    : { ...a, d: 1 }
}
plot.onpointerdown = (e) => {
  if (e.target.closest("#tip") || e.button !== 0) return
  plot.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, local(e))
  initial = { ...gesture(), left, span, ...draw.view, drag: touches.size > 1 }
}
plot.onpointermove = (e) => {
  if (!touches.has(e.pointerId)) return
  touches.set(e.pointerId, local(e))
  let p = gesture(),
    a = initial,
    dx = p.x - a.x,
    dy = p.y - a.y
  if (!a.drag && Math.hypot(dx, dy) < 5) return
  a.drag = true
  let s = clamp((a.span * a.d) / p.d, 2, 1827)
  if (limits && touches.size == 1) {
    let min = clamp(a.min + (dy * (a.max - a.min)) / a.height, 0, 1000 - (a.max - a.min))
    limits = [min, min + a.max - a.min]
  }
  view(a.left + ((a.x - a.x0) * a.span - (p.x - a.x0) * s) / a.width, s)
}
plot.onpointerup = (e) => {
  if (!touches.delete(e.pointerId)) return
  if (!initial.drag) {
    let p = local(e),
      dist = (q) => Math.hypot(q.x - p.x, q.y - p.y),
      near = points.slice().sort((a, b) => dist(a) - dist(b))[0]
    selected = near && dist(near) < 23 && selected !== near.r[0] ? near.r[0] : null
    draw()
  }
  if (touches.size) initial = { ...gesture(), left, span, ...draw.view, drag: true }
}
plot.onpointercancel = () => touches.clear()
plot.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      zoom(Math.exp(e.deltaY * 0.01), clamp((local(e).x - draw.view.x0) / draw.view.width, 0, 1))
    } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault()
      view(left + (e.deltaX / draw.view.width) * span, span)
    }
  },
  { passive: false },
)
plot.onkeydown = (e) => {
  if (e.target.closest("#tip")) return
  if (e.key == "ArrowLeft" || e.key == "ArrowRight")
    view(left + (e.key == "ArrowLeft" ? -1 : 1) * span * 0.15, span)
  else if (["+", "=", "-"].includes(e.key)) zoom(e.key == "-" ? 1.5 : 1 / 1.5)
  else if (["Enter", " "].includes(e.key) && e.target.dataset.day) {
    selected = +e.target.dataset.day
    draw()
    $("tip").querySelector("button").focus()
  } else return
  e.preventDefault()
}
$("plus").onclick = () => zoom(0.65)
$("minus").onclick = () => zoom(1 / 0.65)
$("reset").onclick = start
$("expand").onclick = () => {
  let big = document.body.classList.toggle("full")
  $("expand").innerHTML = icon(big ? "shrink" : "expand")
  $("expand").title = big ? "Exit expanded view" : "Expand chart"
  $("expand").setAttribute("aria-label", $("expand").title)
}
document.onkeydown = (e) => {
  if (e.key == "Escape" && !$("modal").open) {
    if (selected != null) {
      selected = null
      draw()
    } else if (document.body.classList.contains("full")) $("expand").click()
  }
}
;[...$("ranges").children].forEach((b, i) => (b.onclick = () => preset(i)))
;[...$("tabs").children].forEach(
  (b, i) =>
    (b.onclick = () => {
      metric = i
      limits = null
      selected = null
      draw()
    }),
)
function modal(title, html, submit, label) {
  $("title").textContent = title
  $("form").innerHTML =
    html +
    '<p id="error" role="alert" hidden></p>' +
    (submit ? '<button class="primary">' + label + "</button>" : "")
  $("form").onsubmit = (e) => {
    e.preventDefault()
    submit?.()
  }
  if (!$("modal").open) $("modal").showModal()
}
function error(s) {
  $("error").textContent = s
  $("error").hidden = false
}
$("close").onclick = () => $("modal").close()
$("custom").onclick = () => {
  modal(
    "Date range",
    '<label>From<input required type="date" id="from" min="' +
      db.dob +
      '" max="' +
      date(1826) +
      '" value="' +
      date(Math.floor(left)) +
      '"></label><label>To<input required type="date" id="to" min="' +
      date(1) +
      '" max="' +
      date(1827) +
      '" value="' +
      date(Math.ceil(left + span)) +
      '"></label>',
    () => {
      let a = diff($("from").value),
        b = diff($("to").value)
      if (b - a < 2) return error("Choose a range of at least two days.")
      $("modal").close()
      view(a, b - a)
    },
    "Apply dates",
  )
}
$("scale").onclick = () => {
  modal(
    "Vertical scale",
    "<p>" +
      labels[metric] +
      " in " +
      units[metric] +
      '</p><label>Minimum<input type="number" required min="0" step="any" id="low" value="' +
      +draw.view.min.toFixed(3) +
      '"></label><label>Maximum<input type="number" min="0" step="any" required id="high" value="' +
      +draw.view.max.toFixed(3) +
      '"></label><button type="button" id="auto">Fit automatically</button>',
    () => {
      let a = +$("low").value,
        b = +$("high").value
      if (b - a < 0.01 || b > 1000)
        return error("Choose a maximum at least 0.01 above the minimum and no higher than 1000.")
      limits = [a, b]
      selected = null
      $("modal").close()
      draw()
    },
    "Apply scale",
  )
  $("auto").onclick = () => {
    limits = null
    $("modal").close()
    draw()
  }
}
$("profile").onclick = $("create").onclick = () => {
  const editing = !!db.dob
  const prefill =
    !editing &&
    /^\d{4}-\d{2}-\d{2}$/.test(calendarBirth) &&
    calendarBirth <= today() &&
    Number.isFinite(Date.parse(calendarBirth)) &&
    iso(Date.parse(calendarBirth)) === calendarBirth
  const note = editing
    ? "Changing the birth date updates ages and percentiles. Measurement dates stay the same."
    : prefill
      ? "Check the birth date saved in the Sprout calendar. Changes here only affect the tracker."
      : "Choose the chart to use for percentile calculations."
  modal(
    "Baby profile",
    `<p>${note}</p>
 <label>First name (optional)<input id="first" maxlength="28" autocomplete="off"></label>
 <label>Date of birth<input required type="date" id="dob" min="1900-01-01" max="${today()}"></label>
 <label>WHO reference chart<select id="sex" required><option value="">Choose a chart</option><option value="girls">Girls</option><option value="boys">Boys</option></select></label>
 <p>Records stay in this browser. Anyone using this browser profile can see them. Export a copy before clearing browser data.</p>
 ${editing ? '<button type="button" id="clear" class="danger">Clear tracker data</button>' : ""}`,
    () => {
      let dob = $("dob").value,
        rows = db.rows.map(([d, ...v]) => [d - diff(dob), ...v])
      if (
        rows.some((r) => r[0] < 0 || r[0] > 1827 || Date.parse(dob) + r[0] * day > Date.parse(today()))
      )
        return error(
          "A reading would fall before birth, after today or beyond five years. Check the dates.",
        )
      db = { dob, sex: $("sex").value, name: $("first").value.trim(), rows }
      save()
    },
    "Save profile",
  )
  $("first").value = db.name
  $("dob").value = db.dob || (prefill ? calendarBirth : "")
  $("sex").value = db.sex
  if (editing)
    $("clear").onclick = () =>
      modal(
        "Clear tracker data?",
        "<p>This permanently removes the profile and all measurements from this browser. The Sprout calendar keeps its saved birth date.</p>",
        () => {
          try {
            localStorage.removeItem(storageKey)
          } catch {
            return error("Storage is blocked. Clear site data in your browser settings.")
          }
          db = emptyProfile()
          metric = 0
          selected = null
          $("modal").close()
          start()
        },
        "Clear profile and measurements",
      )
}
function measure(r) {
  let last = date(1827) < today() ? date(1827) : today()
  modal(
    r ? "Edit measurement" : "Add measurement",
    '<label>Measurement date<input type="date" required id="when" min="' +
      db.dob +
      '" max="' +
      last +
      '" value="' +
      (r ? date(r[0]) : last) +
      '"><span id="age"></span></label>' +
      ["Weight (kg)", "Length / height (cm)", "Head circumference (cm)"]
        .map(
          (n, i) =>
            "<label>" +
            n +
            '<input type="number" inputmode="decimal" id="v' +
            i +
            '" min="' +
            (i ? ".1" : ".001") +
            '" max="' +
            (i ? 200 : 150) +
            '" step="' +
            (i ? ".1" : ".001") +
            '" value="' +
            (r?.[i + 1] ?? "") +
            '"></label>',
        )
        .join("") +
      (r ? '<button type="button" class="danger" id="del">Delete measurement</button>' : ""),
    () => {
      let d = diff($("when").value),
        vals = labels.map((_, i) => +$("v" + i).value || null)
      if (!vals.some(Boolean)) return error("Enter at least one measurement.")
      if (db.rows.some((x) => x !== r && x[0] === d))
        return error("This date already has a reading. Edit that row instead.")
      db.rows = db.rows.filter((x) => x !== r)
      db.rows.push([d, ...vals])
      if (!vals[metric]) metric = vals.findIndex(Boolean)
      save()
    },
    "Save measurement",
  )
  $("when").oninput = () => {
    $("age").textContent = $("when").value && $("when").validity.valid ? age(diff($("when").value)) : ""
  }
  $("when").oninput()
  if (r)
    $("del").onclick = () => {
      modal(
        "Delete measurement?",
        "<p>Remove the entire entry for " +
          fmt(r[0]) +
          '?</p><button type="button" id="back">Cancel</button>',
        () => {
          db.rows = db.rows.filter((x) => x !== r)
          save()
        },
        "Delete",
      )
      $("back").onclick = () => measure(r)
    }
}
$("add").onclick = () => measure()
$("help").onclick = $("about").onclick = () => {
  modal(
    "Using Sprout",
    "<p>Set up a baby profile, then add a measurement. Tap a point for details, or select a row to find it on the chart. Use the pencil to edit.</p><p>Drag to pan, pinch to zoom or use + and −. The calendar sets exact dates. Auto scale lets you set vertical limits. Reset fits all readings.</p><p><b>Percentile key</b><br>Tap a legend item to hide or show a line. The 50th is the median. The table shows percentile ranks rounded to whole percentages.</p><p>Curves and ranks use the daily WHO " +
      ["weight-for-age", "length-height-for-age", "head-circumference-for-age"]
        .map(
          (x, i) =>
            '<a target="_blank" rel="noopener noreferrer" href="https://www.who.int/tools/child-growth-standards/standards/' +
            x +
            '">' +
            ["weight", "length/height", "head circumference"][i] +
            "</a>",
        )
        .join(", ") +
      " standards" +
      (db.sex ? " for " + db.sex : "") +
      ". Use lying length before two years and standing height after. Age is calculated from birth without a prematurity correction.</p><p>Sprout is an independent personal record. Discuss growth concerns with your child health nurse.</p>",
  )
}
$("export").onclick = () => {
  let csv =
    "Date,Age (days),Age,WHO chart,Weight (kg),Weight percentile,Height (cm),Height percentile,Head (cm),Head percentile\r\n" +
    db.rows
      .map((r) =>
        [
          date(r[0]),
          r[0],
          age(r[0]),
          db.sex,
          ...labels.flatMap((n, m) =>
            r[m + 1] == null
              ? ["", ""]
              : [val(r[m + 1], m), pct(r, m).replace("&lt;", "<").replace("&gt;", ">")],
          ),
        ].join(","),
      )
      .join("\r\n")
  let a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  a.download = "growth-" + today() + ".csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
start()
new ResizeObserver(redraw).observe(plot)
