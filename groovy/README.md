# Groovy

Manage all your coding agents inside Claude Code or Grok Build. Say what you want and add "use Groovy":

- **Routing:** Groovy plans the job and gives each step to Claude, Codex or Grok, on your own computer and with your own logins.
- **Context:** what one agent finds, the next one gets.
- **Memory:** your rules count for every job, and a follow-up knows what was done before.
- **Workspace:** every request, step and answer is saved in your Groovy workspace.

You see every step, and one answer comes back.

> Add Google sign-in to my app. Use Groovy.

It's your own Groovy, with everything it has in the app. So it also works with what isn't in a folder:

> Ask Groovy what's new in my channels.
>
> Create a Mind that answers support questions, and give it the support channel. Use Groovy.
>
> Connect my Gmail with Groovy and tell me who is waiting for an answer.

Groovy reads and prepares things by itself. Before it sends, publishes or deletes something, or starts something that runs later, it shows you exactly what, and waits for your yes. In Claude Code you press Yes or No above the prompt. Anywhere else you answer in the conversation, and Claude or Grok passes it on. When it needs an account, such as Gmail, you connect it on Groovy's page, and the job goes on.

## What you need

- A Groovy account. New accounts start with free credits.
- For work on a project: the Groovy app for your computer. It runs the workers. `/groovy:setup` shows you where to get it.
- For that too: at least one of Claude Code, Codex or Grok, signed in on that computer. Groovy uses the logins you already have.

## Commands

| Command | What it does |
|---|---|
| `/groovy:show` | Opens the panel with the current or last job |
| `/groovy:test` | Runs a one-minute test: one worker writes a word, the others read it back |
| `/groovy:model` | Changes the model Groovy thinks with |
| `/groovy:rules` | Shows, adds or removes your rules |
| `/groovy:stop` | Stops the job |
| `/groovy:setup` | Shows what is ready and what is missing |

Rules for one project go in a file called `GROOVY.md` in its folder.

In Claude Code a panel shows every step. In a window of at least 110 columns it's to the right of your conversation, in a smaller one it's above the prompt. It needs a version that supports mods. In other versions everything works too, and Claude writes the steps in the conversation.

## In Grok Build

It's the same plugin and the same Groovy account. Three things are different:

- Sign in with `/mcps`: choose groovy and press `i`. Your browser opens.
- There is no panel. Grok writes each step in the conversation, with a link to watch the job live in Groovy.
- The commands also work without `groovy:` in front, unless Grok has one with the same name. So it's `/groovy:model`, because `/model` is Grok's own.

## In the cloud

If your account has Groovy Cloud, you can say "do it in the cloud". One Codex or Claude worker then works on a copy from GitHub, also with your laptop closed, and opens a draft pull request. It first asks for your yes to the price, on Groovy's page. A job never goes to the cloud by itself.

## What it sends, and what it runs

The plugin talks to one place: `https://www.gogroovy.ai`. The only thing it needs is your Groovy sign-in, which you give in your browser.

When you start a job it sends your request, the path of the open folder, your computer's name, and the text of `GROOVY.md` if there is one. For something in Groovy itself, such as a channel, it leaves out the folder and `GROOVY.md`. It doesn't read or send your other files or the rest of your conversation. For a job in the cloud it also sends the name of the GitHub repository and the branch, and how many changes GitHub doesn't have yet. Only the numbers, not the changes. The Groovy app on your computer gives the work to your workers, and they work in that folder.

While a job runs, the plugin asks Groovy for the latest steps. That uses no AI. When a job needs you or ends, it leaves Claude a short note. While a worker is changing files, it asks Claude not to edit the same folder.

In Claude Code it runs these small programs on your computer: `hostname` to know which computer this is, `claude mcp login` when you press Sign in, `open` when you press a button that opens a page, and, only for a job in the cloud, `git` to read which repository and branch the folder is on and to count what isn't on GitHub. In Grok Build the plugin runs nothing by itself; Grok may run `hostname`. Claude or Grok keeps your sign-in. The plugin never sees it, and it never asks for passwords, keys or card details.

[Privacy](https://www.gogroovy.ai/privacy)
