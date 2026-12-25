// Everything that has to be true before a new version goes out.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const home = path.dirname(path.dirname(fileURLToPath(import.meta.url))), plugin = path.join(home, 'groovy')
const read = file => JSON.parse(fs.readFileSync(path.join(plugin, file), 'utf8'))
const wrong = []
const { version } = read('.claude-plugin/plugin.json'), server = read('.mcp.json').mcpServers.groovy
if (server.headers['X-Groovy-Plugin'] !== version) wrong.push(`.mcp.json says ${server.headers['X-Groovy-Plugin']}, plugin.json says ${version}`)
if (read('.grok-plugin/plugin.json').version !== version) wrong.push(`.grok-plugin/plugin.json says ${read('.grok-plugin/plugin.json').version}, .claude-plugin/plugin.json says ${version}`)
// Reading a variable is a command, so the person would get a permission question for it.
for (const skill of fs.readdirSync(path.join(plugin, 'skills'))) if (fs.readFileSync(path.join(plugin, 'skills', skill, 'SKILL.md'), 'utf8').includes('GROOVY_WORKER')) wrong.push(`the skill ${skill} tells Claude to look at a variable`)
if (server.url !== 'https://www.gogroovy.ai/api/plugin/mcp') wrong.push('.mcp.json points somewhere else')

const files = fs.readdirSync(home, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath ?? f.path, f.name)).filter(f => !f.includes(`${path.sep}types${path.sep}claude-code`) && !f.startsWith(path.join(home, '.git') + path.sep))
for (const file of files) {
  if (path.basename(file) === '.DS_Store') { wrong.push(`${file} should not be here`); continue }
  // A test uses made-up addresses, and nobody's computer runs it.
  if (/\.(png)$/.test(file) || file.startsWith(path.join(plugin, 'tests') + path.sep)) continue
  for (const [, host] of fs.readFileSync(file, 'utf8').matchAll(/https?:\/\/([\w.-]+)/g)) {
    if (!/^(www\.gogroovy\.ai|localhost|127\.0\.0\.1|example\.com)$/.test(host)) wrong.push(`${path.relative(home, file)} mentions ${host}`)
  }
}
for (const args of [['plugin', 'validate', home], ['plugin', 'validate', plugin], ['plugin', 'test', plugin]]) {
  try { execFileSync('claude', args, { stdio: 'pipe' }); console.log(`✓ claude ${args.slice(0, 2).join(' ')} ${path.basename(args[2])}`) } catch (e) { wrong.push(`claude ${args.join(' ')}\n${e.stdout}${e.stderr}`) }
}
if (wrong.length) { console.error(wrong.map(w => `✗ ${w}`).join('\n')); process.exit(1) }
console.log(`✓ groovy ${version} is good to go`)
