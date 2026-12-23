// opens pages of the built site in headless Chrome: lists what they load, and evaluates something
import { spawn } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { preview } from "vite"
const [dist, ...jobs] = process.argv.slice(2)
const server = await preview({ logLevel: "error", build: { outDir: dist }, preview: { port: 5900 + (process.pid % 90), open: false } })
const base = server.resolvedUrls.local[0]
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${mkdtempSync(join(tmpdir(), "built-"))}`, "--no-first-run", "--use-angle=metal", "about:blank"])
const ws = new WebSocket(await new Promise((r) => { let l = ""; chrome.stderr.on("data", (d) => { l += d; const m = l.match(/DevTools listening on (ws:\S+)/); if (m) r(m[1]) }) }))
await new Promise((r) => (ws.onopen = r))
let id = 0; const pending = new Map(); let urls = [], errors = []
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { pending.get(m.id)?.(m.result ?? m.error); pending.delete(m.id) } if (m.method === "Network.responseReceived") urls.push(`${m.params.response.status} ${new URL(m.params.response.url).pathname}`); if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text) }
let sessionId
const send = (method, params = {}) => new Promise((r) => (pending.set(++id, r), ws.send(JSON.stringify({ id, method, params, sessionId }))))
for (let i = 0; i < jobs.length; i += 2) {
  sessionId = undefined
  const { targetId } = await send("Target.createTarget", { url: "about:blank" })
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId
  urls = []; errors = []
  await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable")
  await send("Page.navigate", { url: new URL(jobs[i], base).href })
  for (let n = 0; n < 200; n++) { const { result } = await send("Runtime.evaluate", { expression: "window.__ready === true" }); if (result?.value) break; await new Promise((r) => setTimeout(r, 100)) }
  const files = urls.filter((u) => !u.includes("/assets/"))
  const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: jobs[i + 1], awaitPromise: true, returnByValue: true })
  console.log(`${jobs[i]}\n   loads: ${files.join(", ")}\n   ${exceptionDetails ? "ERROR " + JSON.stringify(exceptionDetails.exception?.description) : result.value}${errors.length ? "\n   ERRORS " + errors.join(" | ") : ""}`)
  await send("Page.close")
}
ws.close(); chrome.kill(); await server.close(); process.exit(0)
