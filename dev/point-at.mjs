// A copy of the plugin that talks to another Groovy, for trying a change on your own computer.
//   node dev/point-at.mjs http://localhost:47811/api/plugin/mcp /tmp/groovy-local
// The real one always talks to gogroovy.ai, so nothing on someone's computer can send their sign-in elsewhere.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [address, folder] = process.argv.slice(2), plugin = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'groovy')
if (!address || !folder || !/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(address)) { console.error('Usage: node dev/point-at.mjs http://localhost:<port>/api/plugin/mcp <new folder>'); process.exit(1) }
const to = path.resolve(folder)
if (fs.existsSync(to)) { console.error(`${to} already exists. Name a new folder.`); process.exit(1) }
fs.cpSync(plugin, to, { recursive: true })
const file = path.join(to, '.mcp.json'), settings = JSON.parse(fs.readFileSync(file, 'utf8'))
settings.mcpServers.groovy.url = address
fs.writeFileSync(file, JSON.stringify(settings, null, 2) + '\n')
console.log(`claude --plugin-dir ${JSON.stringify(to)}`)
