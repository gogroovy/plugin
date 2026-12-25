// What Groovy sends. A copy of src/lib/groovyPlugin/view.ts in Groovy's own code.
export type Who = "claude" | "codex" | "grok" | "groovy";
export type StepState = "next" | "queued" | "working" | "problem" | "done" | "stopped";
export type StepLine = { text: string; add?: number; del?: number };
export type JobStep = {
  id: string; who: Who; worker: string; title: string; state: StepState;
  /** How long this step has run so far, or took. The server's clock, never the panel's. */
  seconds: number;
  /** Oldest first, at most the last 40. */
  lines: StepLine[];
  /** One short sentence: what came out of it. */
  result?: string;
  note?: { to: Who; text: string };
  /** Groovy added it after the plan was made. */
  added?: true;
  /** It finished, and it found something wrong. */
  issue?: true;
};
export type JobAsk = {
  id: string; question: string; choices: string[]; step?: string;
  /** False when only one of the choices is a valid answer, such as allowing a folder. */
  free: boolean;
  /** Groovy wants to send, publish or delete something, and this is it. Only the person's own yes counts. `question` says the same in short,
   * for plugins from before this was here. */
  approve?: { what: string; details: string; /** The details go on after this. */ cut?: true; /** Things that wait after this one. */ more: number; /** All of it, on Groovy's page. */ link: string };
};
export type JobPause = {
  reason: "credits" | "plan" | "app_offline" | "update_app" | "sign_in" | "no_workers" | "problem"
    /** A cloud job costs money: somebody has to say yes on Groovy's own page. */
    | "approve_cloud" | "connect_github"
    /** `connect_account`: Groovy needs an account. The job goes on by itself after that.
     * `approve_action` is only how a job is saved. Whoever looks at it gets a question, `ask.approve`. */
    | "approve_action" | "connect_account";
  text: string;
  /** Opens one page directly. Absent when there is nothing to do in the browser. */
  link?: string;
};
export type JobState = "starting" | "working" | "asking" | "paused" | "done" | "failed" | "stopped";
export type JobView = {
  id: string;
  /** Changes whenever anything below changes, except the seconds. */
  version: string;
  kind: "job" | "test" | "cloud";
  title: string; state: JobState; seconds: number;
  /** "Codex tests, Claude writes" */
  who?: string;
  /** "on this Mac", "in Groovy Cloud" */
  where: string;
  /** One line for the row above the prompt. */
  now: string;
  /** A worker may be changing files in the folder at this moment. */
  writing: boolean;
  folder: string; model: string;
  steps: JobStep[];
  ask?: JobAsk; pause?: JobPause;
  answer?: string;
  /** "6 files changed", "12 tests pass", "Groovy used $0.14" */
  facts?: string[];
  /** What a cloud job made. `ready`: it's on GitHub. Otherwise the person has to look first. */
  pull?: { ready: boolean; text: string; link: string };
  /** The saved conversation in Groovy. */
  link: string;
};

export type SetupStatus = {
  ready: boolean;
  /** In the order people do them. The first one that isn't done is what to show. */
  steps: { id: "account" | "app" | "workers" | "credits"; done: boolean; text: string; link?: string }[];
  computer: { id: string; name: string; online: boolean } | null;
  clis: { claude: boolean; codex: boolean; grok: boolean };
  workers: { id: string; name: string; who: Who; ownLogin: boolean }[];
  credits: { usd: number | null; low: boolean };
  model: { id: string; name: string };
  /** True until the first test or the first job ran. */
  offerTest: boolean;
};

/** The last picture of a job, and when it arrived. */
export type Seen = { job: JobView; at: number };
/** How the connection to Groovy is doing. */
export type Line = "ok" | "sign_in" | "lost";
/** The row that helps someone get started. */
export type Hint = { kind: "sign_in" | "signing_in" | "next" | "test"; text?: string; link?: string };

declare module "claude-code" {
  interface PluginState {
    groovy: {
      seen: Shaped<Seen | null>;
      /** Jobs that have a row in this conversation, without their long lists. */
      rows: Shaped<Record<string, JobView>>;
      line: Line;
      hint: Shaped<Hint | null>;
      isOpen: boolean;
      /** Someone pressed Stop and hasn't said they're sure. */
      isStopping: boolean;
      /** A press on its way to Groovy: the question or "continue". */
      sending: string;
    };
  }
}
