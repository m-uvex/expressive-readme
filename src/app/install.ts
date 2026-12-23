const GH_API = "https://api.github.com";

export interface DeviceCode {
  device_code: string;
  user_code: string;
  verification_uri: string;
  interval: number;
  expires_in: number;
}

export class InstallError extends Error {}

export async function requestCode(): Promise<DeviceCode> {
  return {
    device_code: "gh-token-flow",
    user_code: "repo, workflow",
    verification_uri: "https://github.com/settings/tokens/new?scopes=repo,workflow&description=expressive-readme",
    interval: 2,
    expires_in: 900,
  };
}

let pendingTokenResolver: ((t: string) => void) | null = null;

export function submitToken(t: string) {
  if (pendingTokenResolver) {
    pendingTokenResolver(t);
    pendingTokenResolver = null;
  }
}

export async function waitForToken(_code: DeviceCode, signal: AbortSignal): Promise<string> {
  const saved = localStorage.getItem("ep:gh_token");
  if (saved) return saved;
  return new Promise((resolve, reject) => {
    pendingTokenResolver = (t: string) => {
      localStorage.setItem("ep:gh_token", t);
      resolve(t);
    };
    signal.addEventListener("abort", () => {
      pendingTokenResolver = null;
      reject(new InstallError("cancel"));
    });
  });
}

async function gh(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch(`${GH_API}${path.startsWith("/") ? "" : "/"}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = r.status === 204 ? null : await r.json().catch(() => null);
  return { status: r.status, body };
}

function base64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export async function whoami(token: string) {
  const r = await gh(token, "/user");
  if (r.status !== 200 || !r.body?.login) {
    // A rejected token would otherwise be reused forever by waitForToken.
    localStorage.removeItem("ep:gh_token");
    throw new InstallError("auth");
  }
  return r.body.login as string;
}

// Organization profiles keep their files in profile/ of the <org>/.github repository.
export async function existingReadme(token: string, owner: string, name = owner, org = false, ownFile = "profile.json") {
  const dir = org ? "profile/" : "";
  const repo = await gh(token, `/repos/${owner}/${name}`);
  if (repo.status === 404) return false;
  const own = await gh(token, `/repos/${owner}/${name}/contents/${dir}${ownFile}`);
  if (own.status === 200) return false;
  const readme = await gh(token, `/repos/${owner}/${name}/contents/${dir}README.md`);
  return readme.status === 200;
}

// Updates
// The daily run commits as github-actions[bot], which rules on the default branch may keep out. What such rules
// say is looked up before the install, because the token here belongs to a person who may well be let through.

const KEY_TITLE = "Expressive Readme updates";
export const KEY_SECRET = "README_DEPLOY_KEY";
const ACTIONS_APP = 15368;
// Rules a plain push cannot meet. The others only forbid things the run never does, such as deleting the branch.
const BLOCKING = new Set(["pull_request", "update", "required_status_checks", "required_signatures", "required_deployments", "merge_queue", "workflows", "code_scanning", "code_quality", "copilot_code_review", "commit_message_pattern", "commit_author_email_pattern", "committer_email_pattern", "file_path_restriction", "file_extension_restriction"]);

interface Actor {
  actor_id: number | null;
  actor_type: string;
  bypass_mode: string;
}

interface Ruleset {
  id: number;
  name: string;
  source_type: string;
  target: string;
  enforcement: string;
  conditions?: unknown;
  rules: unknown[];
  bypass_actors?: Actor[];
}

export interface Updates {
  blocked: boolean;
  ready: boolean; // a key from an earlier install already does the job
  names: string[]; // the rules in the way
  // Why a deploy key is not on offer: only an owner can add one, or a rule sits where the repository cannot change it.
  noKey: null | "admin" | "rule";
  open: Ruleset[]; // rulesets that have to let deploy keys through first
}

const passes = (r: Ruleset, type: string, id?: number) => !!r.bypass_actors?.some((a) => a.actor_type === type && (id === undefined || a.actor_id === id) && a.bypass_mode !== "pull_request");

export async function checkUpdates(token: string, login: string, name: string): Promise<Updates> {
  const free: Updates = { blocked: false, ready: false, names: [], noKey: null, open: [] };
  const at = `/repos/${encodeURIComponent(login)}/${name}`;
  const repo = await gh(token, at);
  if (repo.status !== 200) return free;
  const admin = !!repo.body.permissions?.admin;
  const branch = encodeURIComponent(repo.body.default_branch || "main");

  // Rulesets, of the repository and of its organization.
  const rules = await gh(token, `${at}/rules/branches/${branch}?per_page=100`);
  const ids = new Set<number>((Array.isArray(rules.body) ? rules.body : []).filter((r: { type: string }) => BLOCKING.has(r.type)).map((r: { ruleset_id: number }) => r.ruleset_id));
  const sets = (await Promise.all([...ids].map((id) => gh(token, `${at}/rulesets/${id}`)))).map((r, n): Ruleset => (r.status === 200 ? r.body : { id: [...ids][n], name: "", source_type: "", target: "", enforcement: "", rules: [] }));
  const against = sets.filter((r) => !passes(r, "Integration", ACTIONS_APP));
  const open = against.filter((r) => !passes(r, "DeployKey"));

  // The older branch protection. Its details are for owners only; it treats a deploy key like an owner, who is
  // let through unless the rules are meant for owners too.
  const names = against.map((r) => r.name || `#${r.id}`);
  let strict = false;
  const info = await gh(token, `${at}/branches/${branch}/protection`);
  if (info.status === 200) {
    const p = info.body;
    if (p.required_pull_request_reviews || p.required_status_checks || p.restrictions || p.required_signatures?.enabled || p.lock_branch?.enabled) {
      names.push(repo.body.default_branch);
      strict = !!p.enforce_admins?.enabled || !!p.lock_branch?.enabled;
    }
  }
  if (!names.length) return free;

  const noKey = !admin ? "admin" : strict || open.some((r) => r.source_type !== "Repository" || !r.bypass_actors) ? "rule" : null;
  let ready = false;
  if (!noKey && !open.length) {
    const [secret, keys] = await Promise.all([gh(token, `${at}/actions/secrets/${KEY_SECRET}`), gh(token, `${at}/keys?per_page=100`)]);
    ready = secret.status === 200 && Array.isArray(keys.body) && keys.body.some((k: { title: string; read_only: boolean }) => k.title === KEY_TITLE && !k.read_only);
  }
  return { blocked: true, ready, names, noKey, open };
}

// Makes a deploy key, hands its private half to the workflow and lets it past the rules.
export async function useDeployKey(token: string, login: string, name: string, updates: Updates) {
  const at = `/repos/${encodeURIComponent(login)}/${name}`;
  const { seal, sshKey } = await import("./deploykey");
  const old = await gh(token, `${at}/keys?per_page=100`);
  const lock = await gh(token, `${at}/actions/secrets/public-key`);
  if (lock.status !== 200) throw new InstallError("deployKey");
  const pair = sshKey("expressive-readme");
  const added = await gh(token, `${at}/keys`, { method: "POST", body: JSON.stringify({ title: KEY_TITLE, key: pair.publicKey, read_only: false }) });
  if (added.status !== 201) throw new InstallError("deployKey");
  const drop = (id: number) => gh(token, `${at}/keys/${id}`, { method: "DELETE" });
  const kept = await gh(token, `${at}/actions/secrets/${KEY_SECRET}`, { method: "PUT", body: JSON.stringify({ encrypted_value: seal(pair.privateKey, lock.body.key), key_id: lock.body.key_id }) });
  if (kept.status !== 201 && kept.status !== 204) {
    await drop(added.body.id);
    throw new InstallError("deployKey");
  }
  // The key of an earlier install has lost its other half with the secret just replaced.
  for (const k of Array.isArray(old.body) ? old.body : []) if (k.title === KEY_TITLE) await drop(k.id);
  for (const r of updates.open) {
    // Everything else about the ruleset is sent back as it was.
    const saved = await gh(token, `${at}/rulesets/${r.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: r.name, target: r.target, enforcement: r.enforcement, conditions: r.conditions, rules: r.rules, bypass_actors: [...(r.bypass_actors ?? []), { actor_id: null, actor_type: "DeployKey", bypass_mode: "always" }] }),
    });
    if (saved.status !== 200) throw new InstallError("ruleset");
  }
}

// Lets workflows open pull requests, which is off in new repositories. False when that has to be done by hand.
export async function usePulls(token: string, login: string, name: string): Promise<boolean> {
  const at = `/repos/${encodeURIComponent(login)}/${name}/actions/permissions/workflow`;
  const now = await gh(token, at);
  if (now.status !== 200) return false;
  if (now.body.can_approve_pull_request_reviews) return true;
  const saved = await gh(token, at, { method: "PUT", body: JSON.stringify({ default_workflow_permissions: now.body.default_workflow_permissions, can_approve_pull_request_reviews: true }) });
  return saved.status === 204;
}

// Commits the files to the default branch. Where the rules keep the person out as well, the commit goes to a
// branch of its own, and the address of its pull request is handed back.
export async function install(token: string, login: string, files: Record<string, string>, step: (n: number) => void, name = login, org = false, create = true): Promise<string | null> {
  step(0);
  const owner = encodeURIComponent(login);
  let repo = await gh(token, `/repos/${owner}/${name}`);
  if (!create && repo.status !== 200) throw new InstallError("noRepo");
  if (repo.status === 404) {
    repo = await gh(token, org ? `/orgs/${owner}/repos` : "/user/repos", {
      method: "POST",
      body: JSON.stringify({ name, private: false, auto_init: true, description: "My GitHub profile" }),
    });
    if (repo.status !== 201) throw new InstallError("repo");
  }

  step(1);
  const branch = repo.body?.default_branch || "main";

  // Get the latest commit SHA on the branch
  const branchRef = await gh(token, `/repos/${owner}/${name}/git/ref/heads/${branch}`);
  if (branchRef.status !== 200) throw new InstallError("branchRef");
  const latestCommitSha = branchRef.body?.object?.sha;

  // Get the base tree SHA from the latest commit
  const commit = await gh(token, `/repos/${owner}/${name}/git/commits/${latestCommitSha}`);
  if (commit.status !== 200) throw new InstallError("commit");
  const baseTreeSha = commit.body?.tree?.sha;

  // Create blobs for all files
  step(2);
  const blobs: Array<{ path: string; mode: string; type: string; sha: string }> = [];
  for (const [path, content] of Object.entries(files)) {
    const blob = await gh(token, `/repos/${owner}/${name}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content, encoding: "utf-8" }),
    });
    if (blob.status !== 201) throw new InstallError("blob");
    blobs.push({ path, mode: "100644", type: "blob", sha: blob.body.sha });
  }

  // Create a new tree with all files
  const tree = await gh(token, `/repos/${owner}/${name}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: baseTreeSha, tree: blobs }),
  });
  if (tree.status !== 201) throw new InstallError("tree");
  const newTreeSha = tree.body.sha;

  // Create a single commit with the new tree
  const newCommit = await gh(token, `/repos/${owner}/${name}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message: "Added Expressive Readme",
      tree: newTreeSha,
      parents: [latestCommitSha],
    }),
  });
  if (newCommit.status !== 201) throw new InstallError("commit");
  const newCommitSha = newCommit.body.sha;

  // Update the branch reference to point to the new commit
  const updateRef = await gh(token, `/repos/${owner}/${name}/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: newCommitSha, force: false }),
  });
  let pull: string | null = null;
  if (updateRef.status !== 200) {
    const own = "expressive-readme/install";
    const made = await gh(token, `/repos/${owner}/${name}/git/refs`, { method: "POST", body: JSON.stringify({ ref: `refs/heads/${own}`, sha: newCommitSha }) });
    const moved = made.status === 201 || (await gh(token, `/repos/${owner}/${name}/git/refs/heads/${own}`, { method: "PATCH", body: JSON.stringify({ sha: newCommitSha, force: true }) })).status === 200;
    if (!moved) throw new InstallError("updateRef");
    const asked = await gh(token, `/repos/${owner}/${name}/pulls`, { method: "POST", body: JSON.stringify({ title: "Add Expressive Readme", head: own, base: branch, body: "Adds the generated README and the workflow that keeps it up to date." }) });
    pull = asked.body?.html_url ?? null;
    if (!pull) {
      const there = await gh(token, `/repos/${owner}/${name}/pulls?state=open&head=${owner}:${own}`);
      pull = there.body?.[0]?.html_url ?? null;
    }
    if (!pull) throw new InstallError("updateRef");
  }

  step(3);
  return pull;
}
