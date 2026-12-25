// For a job in the cloud: which repository this folder is, and what GitHub doesn't have yet. Only read, and only counts leave the computer.
import type { EngineInterface } from 'claude-code'

/** The name alone. An address can carry a key, and that stays here. */
export const repositoryOf = (address: string) => /(?:^|[@/.])github\.com[:/]([\w-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(address.trim())?.[1]?.toLowerCase()

export async function onGithub($: EngineInterface, folder: string, asked: unknown) {
  const git = async (...args: string[]) => {
    const r = await $.process.run(['git', '-C', folder, ...args], { timeoutMs: 10_000 }).catch(() => null)
    return r?.exitCode === 0 ? r.stdout.trim() : null
  }
  const wish = typeof asked === 'string' && asked.trim() ? asked.trim() : undefined
  const here = repositoryOf((await git('remote', 'get-url', 'origin')) ?? '')
  const name = wish ? wish.replace(/^https:\/\/github\.com\//i, '').replace(/(\.git)?\/?$/i, '').toLowerCase() : here
  // Someone named another project: what this folder looks like says nothing about that one.
  if (!here || name !== here) return wish ? { repository: wish } : {}
  const [branch, main, status, ahead] = await Promise.all([git('branch', '--show-current'), git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD'), git('status', '--porcelain'), git('rev-list', '--count', 'HEAD', '--not', '--remotes')])
  if (status === null || ahead === null) return { repository: here }
  return { repository: here, folder_state: { branch: branch || null, main: main?.replace(/^origin\//, '') || null, changed: status ? status.split('\n').length : 0, unpushed: Number(ahead) || 0 } }
}
