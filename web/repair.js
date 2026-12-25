const S = JSON.parse(document.getElementById("settings").textContent)
const $ = (id) => document.getElementById(id)
// Numbers stay: Texts {"The file has # pages": "..."} fits every number.
const t = (text) => {
  if (S.texts[text]) return S.texts[text]
  const numbers = text.match(/\d+/g) || [], found = S.texts[text.replace(/\d+/g, "#")]
  return found ? found.replace(/#/g, () => numbers.shift()) : text
}
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = document.querySelector("dialog[open] .error") || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }

async function api(method, path, body) {
  const form = body instanceof FormData
  let r
  try {
    r = await fetch(S.api + path, { method, headers: form ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" }, body: form ? body : body && JSON.stringify(body) })
  } catch { throw new Error("No connection, try again.") }
  if (r.ok && !(r.headers.get("Content-Type") || "").includes("json")) return r.blob()
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { location.href = S.login; throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const kind = e.tagName == "FORM" ? "submit" : e.tagName == "INPUT" ? "change" : "click"
  e.addEventListener(kind, async (event) => {
    event.preventDefault()
    const button = e.tagName == "FORM" ? e.querySelector(".main") : e
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
}

const whole = ["KHR", "VND", "JPY", "KRW"].includes(S.currency) ? 1 : 100
const money = (n) => new Intl.NumberFormat(S.lang, { style: "currency", currency: S.currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole == 1 ? 0 : 2, maximumFractionDigits: whole == 1 ? 0 : 2 }).format(n / whole)
const day = (text) => new Date(text + "T12:00").toLocaleDateString(S.lang, { day: "numeric", month: "long", year: "numeric" })
const names = { received: "Received", checking: "We look for the fault", waiting_answer: "Waiting for your answer", waiting_parts: "Waiting for parts", repairing: "Being repaired", ready: "Ready to pick up", returned: "Returned" }
const short = { ...names, checking: "Checking", waiting_answer: "Waiting for the customer", repairing: "Repairing", ready: "Ready" }
const step = (s, list = names) => t(list[s] || s.replace(/_/g, " "))
const fill = (dl, rows) => dl.replaceChildren(...rows.filter((r) => r[1]).flatMap(([name, value]) => [make("dt", t(name)), make("dd", value)]))

// The menu of small screens closes after a click on a link.
const menu = document.querySelector(".menu"), openMenu = (open) => { $("nav").classList.toggle("open", open); menu.setAttribute("aria-expanded", $("nav").classList.contains("open")) }
menu.onclick = () => openMenu()
$("nav").onclick = (event) => { if (event.target.tagName == "A") openMenu(false) }
$("error").onclick = () => say("")
// reveal: the page comes when its data is here, so nothing jumps.
const reveal = () => { document.querySelector("main").hidden = false }
// strip: key numbers, a missing value is a dash.
const strip = (list) => $("cards").replaceChildren(...list.map(([name, value, look]) => { const c = make("div", null, "card"); c.append(make("div", t(name), "k"), make("div", value || "—", "v " + (look || ""))); return c }))
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }

if (S.mode == "customer") customer()
else shop()

function customer() {
  let who = JSON.parse(sessionStorage.getItem("repair") || "null"), ticket = null
  const load = async () => {
    const { ticket: k, steps, links } = await api("POST", "/track", who)
    sessionStorage.setItem("repair", JSON.stringify(who))
    ticket = k
    $("find").hidden = true
    $("ticket").hidden = false
    $("code").textContent = k.code
    const now = k.status == "waiting_answer" && k.refused ? t("You said no") : k.status == "waiting_answer" && k.price && k.agreed == k.price ? t("You said yes") : step(k.status)
    const at = steps.indexOf(k.status)
    strip([["Now", now], ["Product", k.product], ["Price", k.price ? money(k.price) : ""], ["Paid", k.paid ? money(k.paid) : ""], ["Warranty", t(k.warranty ? "Yes" : "No")]])
    $("steps").replaceChildren(...steps.map((s, i) => {
      const tr = make("tr", null, i == at ? "now" : "")
      if (i == at) tr.setAttribute("aria-current", "step")
      tr.append(cell("num muted", String(i + 1)), cell("", step(s)), cell("num", i < at || i == at && at == steps.length - 1 ? make("span", t("Done"), "badge ok") : i == at ? make("span", t("Now"), "badge info") : "—"))
      return tr
    }))
    $("message").textContent = k.message
    $("message").hidden = !k.message
    const asks = k.price > 0 && k.agreed != k.price && !k.refused && k.status != "ready" && at < steps.length - 1
    $("ask").hidden = !asks
    $("price").textContent = money(k.price)
    $("links").replaceChildren(...links.map((l) => { const a = make("a", t(l.text), "button"); a.href = l.url; return a }))
    fill($("facts"), [["Fault", k.problem], ["Serial number", k.serial], ["Your answer", k.price ? k.refused ? t("you said no") : k.agreed == k.price ? t("you said yes") : "" : ""], ["Came in", k.created_at ? new Date(k.created_at).toLocaleDateString(S.lang, { dateStyle: "long" }) : ""]])
  }
  const answer = async (yes) => {
    try { await api("POST", "/answer", { ...who, price: ticket.price, yes }) } catch (error) { if (error.status == 409) await load(); throw error }
    await load()
  }
  press($("find"), async () => { who = { code: $("f_code").value, phone: $("f_phone").value }; await load() })
  press($("yes"), () => answer(true))
  press($("no"), async () => { if (confirm(t("Say no to this price? The shop will call you."))) await answer(false) })
  $("other").onclick = () => { sessionStorage.removeItem("repair"); $("ticket").hidden = true; $("find").hidden = false; say("") }
  press($("warranty"), async () => {
    $("covered").textContent = ""
    const u = await api("GET", "/warranty/" + encodeURIComponent($("serial").value.trim()))
    $("covered").textContent = u.product + ": " + (u.warranty ? t("warranty until") + " " + day(u.warranty_until) : u.warranty_until ? t("the warranty ended on") + " " + day(u.warranty_until) : t("no warranty"))
  })
  if (who) load().catch((error) => { sessionStorage.removeItem("repair"); say(error.message) }).finally(reveal)
  else reveal()
}

function shop() {
  let open = null, all = [], unitPage = 1
  const age = (k) => { const n = Math.floor((Date.now() - k.created_at) / 864e5); return n < 1 ? t("Today") : new Intl.RelativeTimeFormat(S.lang).format(-n, "day") }
  const yes = (k) => k.price > 0 && k.agreed == k.price && k.status == "waiting_answer"
  const look = { ready: "ok", waiting_answer: "warn", waiting_parts: "warn", repairing: "info" }
  let tab = new URLSearchParams(location.search).get("step")
  if (!S.steps.includes(tab)) tab = ""
  const row = (k) => {
    const tr = make("tr"), code = make("button", k.code, "link"), state = cell("", make("span", step(k.status, short), "badge " + (look[k.status] || "")))
    code.type = "button"
    code.onclick = () => show(k)
    if (k.refused) state.append(make("span", t("Said no to") + " " + money(k.price), "said neg"))
    else if (yes(k)) state.append(make("span", t("Said yes to") + " " + money(k.price), "said pos"))
    const left = k.price - k.paid, who = cell("ph-hide", k.name)
    who.append(make("small", k.phone))
    tr.append(cell("", code), cell("wrap", k.product), who, state, cell("num ph-hide", k.price ? money(k.price) : "—"), cell("num ph-hide", left > 0 ? money(left) : "—"), cell("num ph-hide", age(k)))
    return tr
  }
  const draw = () => {
    const shown = all.filter((k) => !tab || k.status == tab)
    $("tabs").replaceChildren(...["", ...S.steps.slice(0, -1)].map((s) => {
      const b = make("button", s ? step(s, short) : t("All"), s == tab ? "on" : "")
      b.type = "button"
      b.setAttribute("aria-pressed", s == tab)
      b.append(make("i", all.filter((k) => !s || k.status == s).length))
      b.onclick = () => { tab = s; history.replaceState(null, "", s ? "?step=" + encodeURIComponent(s) : location.pathname); draw(); $("tabs").querySelector(".on").focus() }
      return b
    }))
    $("rows").replaceChildren(...shown.map(row))
    $("nothing").hidden = shown.length > 0
    $("nothing").textContent = t(all.length ? "No repairs in this step." : 'No open repairs. Press "New repair" when a customer brings something.')
    const count = (fits) => String(all.filter(fits).length)
    strip([["Open", count(() => true)], ["Said yes", count(yes), "pos"], ["Said no", count((k) => k.refused), "neg"], ["Ready", count((k) => k.status == "ready")],
      ["To pay", money(all.reduce((sum, k) => sum + (k.refused ? 0 : Math.max(0, k.price - k.paid)), 0))], ["Oldest", all.length ? age(all.reduce((old, k) => k.created_at < old.created_at ? k : old)) : ""]])
  }
  const load = async () => {
    const list = []
    for (let page = 1; page <= 10; page++) { // 500 open repairs
      const some = await api("GET", "/admin/tickets?page=" + page)
      list.push(...some)
      if (some.length < 50) break
    }
    all = list
    draw()
  }
  const show = (k) => {
    open = k
    $("k_code").textContent = k.code
    fill($("k_facts"), [["Product", k.product], ["Customer", k.name + ", " + k.phone], ["Fault", k.problem], ["Serial number", k.serial], ["Warranty", k.warranty ? t("Yes") : ""], ["Came in", new Date(k.created_at).toLocaleDateString(S.lang, { dateStyle: "long" })],
      ["Price", k.price ? t(k.refused ? "The customer said no" : k.agreed == k.price ? "The customer said yes" : "No answer yet") : ""]])
    $("k_status").value = k.status; $("k_price").value = k.price / whole || ""; $("k_paid").value = k.paid / whole || ""; $("k_message").value = k.message; $("k_note").value = k.note || ""
    const next = S.steps[S.steps.indexOf(k.status) + 1]
    $("next").hidden = !next
    if (next) $("next").textContent = t("Next:") + " " + step(next, short)
    if (!$("box").open) { $("box").querySelector(".error").textContent = ""; $("box").showModal() }
  }
  const change = async (body) => { show(await api("PUT", "/admin/tickets/" + encodeURIComponent(open.code), body)); await load() }
  const form = () => ({ price: Math.round($("k_price").value * whole), paid: Math.round($("k_paid").value * whole), message: $("k_message").value, note: $("k_note").value })
  for (const s of S.steps) { const o = make("option", step(s, short)); o.value = s; $("k_status").append(o) }
  press($("save"), () => change({ ...form(), status: $("k_status").value }))
  press($("next"), () => change({ ...form(), status: S.steps[S.steps.indexOf(open.status) + 1] }))
  $("paper").onclick = () => print()
  press($("find"), async () => {
    show(await api("GET", "/admin/tickets/" + encodeURIComponent($("q").value.trim())))
  })
  $("add").onclick = () => { $("new").querySelector("form").reset(); $("n_known").textContent = ""; $("new").querySelector(".error").textContent = ""; $("new").showModal() }
  $("n_serial").onchange = async () => {
    $("n_known").textContent = ""
    if (!$("n_serial").value.trim()) return
    try { const u = await api("GET", "/warranty/" + encodeURIComponent($("n_serial").value.trim())); $("n_product").value = u.product; $("n_known").textContent = t(u.warranty ? "Sold here, with warranty" : "Sold here, no warranty now") } catch (error) { if (error.status != 404) say(error.message) }
  }
  press($("new").querySelector("form"), async () => {
    const v = (id) => $(id).value
    const k = await api("POST", "/admin/tickets", { serial: v("n_serial"), product: v("n_product"), name: v("n_name"), phone: v("n_phone"), problem: v("n_problem"), price: Math.round(v("n_price") * whole) })
    $("new").close()
    await load()
    show(k)
  })
  const units = async () => {
    const list = await api("GET", "/admin/units?" + new URLSearchParams({ q: $("u_q").value, page: unitPage }))
    $("u_rows").replaceChildren(...list.map((u) => { const tr = make("tr"); tr.append(make("td", u.serial), cell("wrap", u.product), cell("ph-hide", u.sold_at), make("td", u.warranty_until || "—")); return tr }))
    $("u_none").hidden = list.length > 0
    $("u_next").hidden = list.length < 50
  }
  press($("u_find"), async () => { unitPage = 1; await units() })
  press($("u_more"), async () => { unitPage++; await units() })
  press($("u_new"), async () => {
    await api("POST", "/admin/units", { serial: $("u_serial").value, product: $("u_product").value, sold_at: $("u_sold").value, warranty_until: $("u_until").value })
    $("u_new").reset()
    unitPage = 1
    await units()
  })
  for (const b of document.querySelectorAll(".close")) b.onclick = () => b.closest("dialog").close()
  strip([["Open"], ["Said yes"], ["Said no"], ["Ready"], ["To pay"], ["Oldest"]])
  Promise.all([load(), units()]).catch((error) => say(error.message)).finally(reveal)
}
