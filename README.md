# Groovy for Claude Code and Grok Build

One plugin: [groovy](groovy/README.md). It lets you manage all your coding agents inside Claude or Grok: Groovy picks who does what, passes the context along, and keeps all the work in one workspace.

## Install

In Claude Code, type:

```text
/plugin install groovy --marketplace gogroovy/plugin
```

Then press **Sign in** above the prompt. If you don't see it, type `/mcp`, choose groovy and sign in. To see it work, type `/groovy:test`.

It's then also in the Code tab of the Claude app, in every new session on this computer.

For chats and projects in Claude: open **Plugins**, press **Add**, then **Add custom connector**, and paste `https://www.gogroovy.ai/api/plugin/mcp`. Sign in to Groovy and press **Approve**.

For Grok Build, type this in your terminal:

```bash
grok plugin install gogroovy/plugin#groovy --trust
```

Then start `grok`, type `/mcps`, choose groovy and press `i` to sign in.

## Try it without an account

`dev/pretend-groovy.mjs` stands in for Groovy on your computer. It runs no AI and changes no files.

```bash
node dev/pretend-groovy.mjs
```

In another terminal:

```bash
node dev/point-at.mjs http://localhost:47811/api/plugin/mcp /tmp/groovy-local
claude --plugin-dir /tmp/groovy-local
```

Type `/groovy:test`. The settings at the top of the file show a sign-in, a pause for credits or a lost connection.

## Check a change

```bash
node dev/check.mjs
```

A new version changes the number in `groovy/.claude-plugin/plugin.json`, `groovy/.grok-plugin/plugin.json` and `groovy/.mcp.json`. The check fails when they differ.

[MIT license](LICENSE)
