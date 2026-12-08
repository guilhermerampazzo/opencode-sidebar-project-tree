const { Plugin, Style } = require("@opencode/plugin/gui")

const css = String.raw`
  [data-slot="vertical-tabs"] [data-sidebar-group][data-project-running] {
    background-color: color-mix(in oklab, var(--v2-text-text-base) 7%, transparent);
  }

  [data-slot="vertical-tabs"] [data-sidebar-group][data-project-running] > button {
    color: var(--v2-text-text-base);
  }

  [data-slot="vertical-tabs"] [data-sidebar-group][data-project-running] > button > span:first-child {
    position: relative;
  }

  [data-slot="vertical-tabs"] [data-sidebar-group][data-project-running] > button > span:first-child::after {
    content: "";
    position: absolute;
    inset-block-end: -1px;
    inset-inline-end: -1px;
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background-color: currentColor;
    box-shadow: 0 0 0 2px var(--v2-background-bg-base, transparent);
  }

  html[data-motion="full"]
    [data-slot="vertical-tabs"]
    [data-sidebar-group][data-project-running]
    > button
    > span:first-child::after {
    animation: sidebar-project-highlight-pulse 1.8s ease-in-out infinite;
  }

  @keyframes sidebar-project-highlight-pulse {
    0%,
    100% {
      opacity: 1;
      transform: scale(1);
    }

    50% {
      opacity: 0.45;
      transform: scale(0.8);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    [data-slot="vertical-tabs"] [data-sidebar-group][data-project-running] > button > span:first-child::after {
      animation: none;
    }
  }

  [data-slot="vertical-tabs"]
    button[data-titlebar-tab-action][title]
    > span:last-child[data-sidebar-time] {
    width: auto;
    min-width: 1rem;
    gap: 5px;
    justify-content: flex-end;
  }

  [data-slot="vertical-tabs"]
    button[data-titlebar-tab-action][title]
    > span:last-child[data-sidebar-time]::before {
    content: attr(data-sidebar-time);
    color: var(--v2-text-text-faint);
    font-size: 11px;
    font-weight: 400;
    line-height: var(--line-height-compact);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  [data-slot="vertical-tabs"] [data-slot="tab-status"][data-sidebar-time] {
    display: flex;
    align-items: center;
    width: auto;
    min-width: 1rem;
    gap: 5px;
    justify-content: flex-end;
  }

  [data-slot="vertical-tabs"] [data-slot="tab-status"][data-sidebar-time]::before {
    content: attr(data-sidebar-time);
    color: var(--v2-text-text-faint);
    font-size: 11px;
    font-weight: 400;
    line-height: var(--line-height-compact);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  [data-slot="vertical-tabs"] [data-titlebar-tab] [data-slot="tab-title"] {
    box-sizing: border-box;
    margin-inline-end: 3.25rem;
  }

  [data-fork-prefix]::before {
    content: attr(data-fork-prefix);
    color: var(--v2-text-text-muted);
    font-family: var(--font-family-mono);
    font-size: 12px;
    font-weight: 400;
    white-space: pre;
    margin-inline-end: 1px;
  }

  [data-sidebar-fork-indent] {
    margin-inline-start: 22px;
  }

  [data-sidebar-fork-toggle] {
    display: inline-flex;
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    border-radius: 3px;
    color: var(--v2-text-text-muted);
    font-family: var(--font-family-mono);
    font-size: 10px;
    line-height: 1;
    cursor: pointer;
    user-select: none;
  }

  [data-sidebar-fork-toggle]:hover {
    background-color: var(--v2-overlay-simple-overlay-hover);
    color: var(--v2-text-text-base);
  }

  [data-sidebar-fork-toggle]:focus-visible {
    outline: 1px solid var(--v2-border-border-focus, currentColor);
    outline-offset: 1px;
  }
`

const RUNNING = '[data-component="activity-ring"]'
const HEADER = "[data-sidebar-group]"
const SIDEBAR = '[data-slot="vertical-tabs"]'
const WATCHED = `${SIDEBAR},${HEADER},${RUNNING}`
const COLLAPSED_KEY = "sidebar-project-tree:collapsed"

function loadCollapsed() {
  try {
    const raw = localStorage.getItem(COLLAPSED_KEY)

    if (!raw) return new Set()

    const value = JSON.parse(raw)

    return new Set(Array.isArray(value) ? value : Object.keys(value ?? {}))
  } catch {
    return new Set()
  }
}

function saveCollapsed(value) {
  try {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...value]))
  } catch {}
}

function groupRunning(header) {
  let node = header.nextElementSibling

  while (node) {
    if (node.matches(HEADER)) return false

    if (node.querySelector(RUNNING)) return true

    node = node.nextElementSibling
  }

  return false
}

function sessionLabel(session) {
  if (!session.title) return "New session"

  return session.title.startsWith("New session - ") ? "New session" : session.title
}

function buildSessions(sessions) {
  const byId = new Map()
  const byProject = new Map()

  for (const session of sessions) {
    if (session.parentID) continue
    if (session.time?.archived !== undefined) continue

    byId.set(session.id, session)

    const project = session.projectID ?? "other"
    const entries = byProject.get(project) ?? []

    entries.push(session)
    byProject.set(project, entries)
  }

  for (const entries of byProject.values()) {
    entries.sort((a, b) => (b.time?.updated ?? 0) - (a.time?.updated ?? 0))
  }

  return { byId, byProject }
}

function formatAge(updated, now) {
  if (!updated) return undefined

  const minutes = Math.floor((now - updated) / 60000)

  if (minutes < 1) return "agora"
  if (minutes < 60) return `${minutes}min`

  const hours = Math.floor(minutes / 60)

  if (hours < 24) return `${hours}h`

  return `${Math.floor(hours / 24)}d`
}

function sameOrder(a, b) {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

function markRunning() {
  for (const header of document.querySelectorAll(`${SIDEBAR} ${HEADER}`)) {
    if (groupRunning(header)) header.setAttribute("data-project-running", "")
    else header.removeAttribute("data-project-running")
  }
}

function tabSession(item) {
  const tab = item.querySelector("[data-titlebar-tab]")

  if (!tab) return undefined

  const href = tab.querySelector("[data-titlebar-tab-link]")?.getAttribute("href") ?? ""
  const match = href.match(/\/session\/([^/?#]+)/)

  return { tab, sessionID: match?.[1] }
}

function collectRows(header, sessions, byId, openIDs) {
  const used = new Set()
  const rows = []

  let node = header.nextElementSibling

  while (node) {
    if (node.matches(HEADER)) break

    if (node.matches("button[data-titlebar-tab-action][title]")) {
      const title = node.getAttribute("title")
      const session = sessions.find(
        (item) => !used.has(item.id) && !openIDs.has(item.id) && sessionLabel(item) === title,
      )

      if (session) used.add(session.id)

      rows.push({
        item: node,
        kind: "recent",
        status: node.lastElementChild,
        title: node.querySelector('span[dir="auto"]'),
        session,
      })
    } else {
      const found = tabSession(node)

      if (found) {
        let session = found.sessionID ? byId.get(found.sessionID) : undefined
        const title = found.tab.querySelector('[data-slot="tab-title"]')?.textContent

        if (!session && title) {
          session = sessions.find((item) => !used.has(item.id) && sessionLabel(item) === title)
        }

        if (session) used.add(session.id)

        rows.push({
          item: node,
          kind: "tab",
          draft: !found.sessionID,
          status: found.tab.querySelector('[data-slot="tab-status"]'),
          title: found.tab.querySelector('[data-slot="tab-title"]'),
          session,
        })
      }
    }

    node = node.nextElementSibling
  }

  return rows
}

function activity(row) {
  if (row.draft) return Number.MAX_SAFE_INTEGER

  return row.session?.time?.updated ?? 0
}

function treeOrder(rows, collapsed) {
  rows.forEach((row, index) => {
    row.index = index
    row.familyTime = undefined
    row.last = false
  })

  const byId = new Map()

  for (const row of rows) {
    if (row.session) byId.set(row.session.id, row)
  }

  const children = new Map()
  const roots = []

  for (const row of rows) {
    const parentID = row.session?.fork?.sessionID
    const parent = parentID ? byId.get(parentID) : undefined

    if (parent) {
      const list = children.get(parent.session.id) ?? []

      list.push(row)
      children.set(parent.session.id, list)
    } else {
      roots.push(row)
    }
  }

  const visiting = new Set()

  const familyTime = (row) => {
    if (row.familyTime !== undefined) return row.familyTime
    if (visiting.has(row)) return activity(row)

    visiting.add(row)

    let time = activity(row)

    for (const child of children.get(row.session?.id) ?? []) {
      time = Math.max(time, familyTime(child))
    }

    visiting.delete(row)
    row.familyTime = time

    return time
  }

  const byActivity = (a, b) => familyTime(b) - familyTime(a) || a.index - b.index

  for (const list of children.values()) list.sort(byActivity)

  roots.sort(byActivity)

  for (const list of children.values()) {
    list.forEach((row, index) => {
      row.last = index === list.length - 1
    })
  }

  const ordered = []
  const seen = new Set()

  const visit = (row, depth, guide, hidden) => {
    if (seen.has(row)) return

    seen.add(row)

    const kids = children.get(row.session?.id) ?? []

    row.hasChildren = kids.length > 0
    row.collapsed = row.hasChildren && !!row.session && collapsed.has(row.session.id)
    row.hidden = hidden
    row.prefix = depth === 0 ? "" : `${guide}${row.last ? "└─ " : "├─ "}`

    ordered.push(row)

    const nextGuide = depth === 0 ? "" : `${guide}${row.last ? "   " : "│  "}`
    const nextHidden = hidden || row.collapsed

    for (const child of kids) visit(child, depth + 1, nextGuide, nextHidden)
  }

  for (const root of roots) visit(root, 0, "", false)
  for (const row of rows) if (!seen.has(row)) visit(row, 0, "", false)

  return ordered
}

function createToggle(title, owner, onToggle) {
  const toggle = document.createElement("span")

  toggle.setAttribute("data-sidebar-fork-toggle", "")
  toggle.setAttribute("role", "button")
  toggle.tabIndex = 0
  toggle.dataset.owner = owner

  const stop = (event) => {
    event.preventDefault()
    event.stopPropagation()
  }

  const flip = () => {
    const id = toggle.dataset.session

    if (id) onToggle(id)
  }

  toggle.addEventListener("mousedown", stop)
  toggle.addEventListener("pointerdown", stop)
  toggle.addEventListener("click", (event) => {
    stop(event)
    flip()
  })
  toggle.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return

    stop(event)
    flip()
  })

  title.before(toggle)

  return toggle
}

function applyRow(row, now, owner, onToggle) {
  const item = row.item

  item.style.display = row.hidden ? "none" : ""
  item.toggleAttribute("data-sidebar-fork-hidden", !!row.hidden)

  const age = row.session ? formatAge(row.session.time?.updated, now) : undefined
  const status = row.status

  if (status && status.matches("span")) {
    if (age) status.setAttribute("data-sidebar-time", age)
    else status.removeAttribute("data-sidebar-time")
  }

  const title = row.title

  if (!title) return

  let toggle = title.previousElementSibling

  if (toggle && !toggle.matches("[data-sidebar-fork-toggle]")) toggle = undefined

  if (toggle && toggle.dataset.owner !== owner) {
    toggle.remove()
    toggle = undefined
  }

  if (row.hasChildren && row.session) {
    if (!toggle) toggle = createToggle(title, owner, onToggle)

    toggle.dataset.session = row.session.id
    toggle.textContent = row.collapsed ? "○" : "●"
    toggle.title = row.collapsed ? "Expand forks" : "Collapse forks"
    toggle.setAttribute("aria-label", toggle.title)
    toggle.setAttribute("aria-expanded", String(!row.collapsed))
    title.removeAttribute("data-sidebar-fork-indent")
  } else {
    if (toggle) toggle.remove()

    if (row.session?.fork) title.setAttribute("data-sidebar-fork-indent", "")
    else title.removeAttribute("data-sidebar-fork-indent")
  }

  if (row.prefix) title.setAttribute("data-fork-prefix", row.prefix)
  else title.removeAttribute("data-fork-prefix")
}

function reorder(ordered, header, rows) {
  const current = rows.map((row) => row.item)
  const desired = ordered.map((row) => row.item)

  if (sameOrder(current, desired)) return

  const known = new Set(current)

  let nextHeader

  for (let node = header.nextElementSibling; node; node = node.nextElementSibling) {
    if (node.matches(HEADER)) {
      nextHeader = node
      break
    }
  }

  let more

  for (let node = header.nextElementSibling; node && node !== nextHeader; node = node.nextElementSibling) {
    if (!known.has(node) && node.matches('button[data-component="button-v2"]')) more = node
  }

  const fragment = document.createDocumentFragment()

  for (const item of desired) fragment.append(item)

  if (more) more.before(fragment)
  else if (nextHeader) nextHeader.before(fragment)
  else header.parentElement.append(fragment)
}

function applyRows(rows, header, now, collapsed, owner, onToggle) {
  if (rows.length === 0) return

  const ordered = treeOrder(rows, collapsed)

  for (const row of ordered) applyRow(row, now, owner, onToggle)

  reorder(ordered, header, rows)
}

function applyProject(header, sessions, byId, openIDs, now, collapsed, owner, onToggle) {
  const rows = collectRows(header, sessions, byId, openIDs)

  applyRows(rows, header, now, collapsed, owner, onToggle)
}

function paint(state, openIDs, now, collapsed, owner, onToggle) {
  markRunning()

  for (const header of document.querySelectorAll(`${SIDEBAR} ${HEADER}`)) {
    const key = header.getAttribute("data-sidebar-group") ?? ""
    const marker = key.lastIndexOf("project:")

    if (marker === -1) continue

    const project = key.slice(marker + "project:".length)

    applyProject(
      header,
      state.byProject.get(project) ?? [],
      state.byId,
      openIDs,
      now,
      collapsed,
      owner,
      onToggle,
    )
  }
}

function watch(ctx) {
  let state = { byId: new Map(), byProject: new Map() }
  let fetched = 0
  let pending
  let frame = 0

  const collapsed = loadCollapsed()
  const owner = crypto.randomUUID?.() ?? String(Math.random())

  const onToggle = (id) => {
    if (collapsed.has(id)) collapsed.delete(id)
    else collapsed.add(id)

    saveCollapsed(collapsed)
    schedule()
  }

  const schedule = () => {
    if (frame) return

    frame = requestAnimationFrame(() => {
      frame = 0

      const openIDs = new Set()

      for (const tab of ctx.tabs.list()) {
        if (tab.session) openIDs.add(tab.session.id)
      }

      paint(state, openIDs, Date.now(), collapsed, owner, onToggle)
    })
  }

  const refresh = () => {
    if (pending) return pending

    const clients = ctx.servers.list().flatMap((id) => {
      const server = ctx.servers.get(id)

      return server ? [server.client] : []
    })

    pending = Promise.all(
      clients.map((client) => {
        try {
          return client.session
            .list({ limit: 200 })
            .then((result) => result?.data ?? [])
            .catch(() => [])
        } catch {
          return []
        }
      }),
    )
      .then((lists) => {
        const next = buildSessions(lists.flat())

        if (next.byId.size > 0) {
          state = next
          fetched = Date.now()
        }
      })
      .catch(() => {})
      .finally(() => {
        pending = undefined
        schedule()
      })

    return pending
  }

  const maybeRefresh = () => {
    if (Date.now() - fetched > 15000) void refresh()
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target

      if (target instanceof Element && target.closest(SIDEBAR)) {
        maybeRefresh()
        return schedule()
      }

      for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) {
        if (node instanceof Element && (node.matches(WATCHED) || node.querySelector(WATCHED))) {
          maybeRefresh()
          return schedule()
        }
      }
    }
  })

  observer.observe(document.body, { childList: true, subtree: true })
  schedule()
  void refresh()

  const timer = setInterval(() => {
    void refresh()
    schedule()
  }, 30000)

  return () => {
    observer.disconnect()
    clearInterval(timer)

    if (frame) cancelAnimationFrame(frame)

    for (const header of document.querySelectorAll(HEADER)) header.removeAttribute("data-project-running")
    for (const toggle of document.querySelectorAll("[data-sidebar-fork-toggle]")) toggle.remove()
    for (const item of document.querySelectorAll("[data-sidebar-fork-hidden]")) {
      item.removeAttribute("data-sidebar-fork-hidden")
      item.style.display = ""
    }
    for (const status of document.querySelectorAll("[data-sidebar-time]")) status.removeAttribute("data-sidebar-time")
    for (const title of document.querySelectorAll("[data-fork-prefix]")) title.removeAttribute("data-fork-prefix")
    for (const title of document.querySelectorAll("[data-sidebar-fork-indent]")) {
      title.removeAttribute("data-sidebar-fork-indent")
    }
  }
}

module.exports = Plugin.define({
  setup(ctx) {
    ctx.add(Style, css)

    if (document.body) return watch(ctx)

    let stop
    let frame = requestAnimationFrame(() => {
      frame = 0
      stop = watch(ctx)
    })

    return () => {
      if (frame) cancelAnimationFrame(frame)
      stop?.()
    }
  },
})
