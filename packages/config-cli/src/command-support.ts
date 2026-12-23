import {
  BODY_TOO_LARGE_REASON,
  UNKNOWN_OPERATION_REASON,
  type AssetSummary
} from "@work-shape/catalyst-api-contract";
import {
  CONFIG_ASSET_KINDS,
  agentConfigSchema,
  isRecord,
  skillConfigSchema,
  type AgentConfig,
  type SkillConfig
} from "@work-shape/catalyst-asset-schemas";
import { sha256Hex as assetHash } from "./sha256";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { ConfigApiError, createConfigApi, type ConfigApi, type ConfigApiOptions } from "./api";
import { refuseLinks, writeFolderFiles, sha256 } from "./asset-folder";
import { extraHashes, fileBytes, folderHashes, type SkillFolderFile } from "./skill-folder";
import { credentialOrigin, readStoredCredential } from "./credentials";
import { readConfigCliEnv, type ConfigCliEnv } from "./env";
import {
  GUARDRAIL_CHECK_FILE,
  GUARDRAIL_FILE,
  parseGuardrailFiles,
  serializeGuardrailFiles,
  type GuardrailDefinition
} from "./guardrail-files";
import {
  CANONICAL_FORM_VERSION,
  canonicalizeSkillConfig,
  serializeAgentYaml,
  serializeSkillMarkdown,
  type AssetProvenance
} from "./serialization";
import {
  MANIFEST_FILENAME,
  STATE_FILENAME,
  WorkingCopyValidationError,
  readManifest,
  readManifestIfPresent,
  readStateFile,
  readWorkingCopy,
  resolveInstance,
  writeStateFile,
  type DeletedAssetBaseline,
  type InstanceBaseline,
  type ManifestInstance,
  type ResolvedInstance,
  type WorkingCopyBundle
} from "./working-copy";

export interface ConfigCommandOptions {
  cwd: string;
  dir?: string;
  instance?: string;
  force?: boolean;
  prune?: boolean;
  /** On push: publish each agent draft the push wrote. */
  publish?: boolean;
  only?: string[];
  /** The workspace `pull` binds the working copy to, or finds it bound to. */
  workspace?: string;
  assetKind?: AssetKindName;
  assetName?: string;
  fetchImpl?: ConfigApiOptions["fetchImpl"];
  /** Waits between tries of a call. Tests pass one that does not wait. */
  sleep?: (milliseconds: number) => Promise<void>;
  env?: Readonly<Record<string, string | undefined>>;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  /** Asks the person at the terminal. Absent where nobody can be asked. */
  prompt?: (question: string) => Promise<string>;
}

export function canonicalBundleFiles(bundle: WorkingCopyBundle): Map<string, string> {
  const files = new Map<string, string>();
  files.set(
    MANIFEST_FILENAME,
    bundle.defaultAgentName === undefined
      ? ""
      : `defaultAgentName: ${JSON.stringify(bundle.defaultAgentName)}\n`
  );
  for (const agent of [...bundle.agents].sort(byName)) {
    setUnique(files, `agents/${agent.name}.agent.yaml`, serializeAgentYaml(agent));
  }
  for (const skill of [...bundle.skills].sort(byName)) {
    setUnique(files, `skills/${skill.name}/SKILL.md`, serializeSkillMarkdown(skill));
    for (const resource of skill.resources ?? []) {
      setUnique(files, `skills/${skill.name}/${resource.path}`, resource.content);
    }
  }
  for (const guardrail of [...bundle.guardrails].sort(byName)) {
    const written = serializeGuardrailFiles(guardrail);
    setUnique(files, `guardrails/${guardrail.name}/${GUARDRAIL_FILE}`, written.yaml);
    if (written.checkMd !== undefined) {
      setUnique(files, `guardrails/${guardrail.name}/${GUARDRAIL_CHECK_FILE}`, written.checkMd);
    }
  }
  return files;
}

interface ConfigAssetSelector {
  kind: AssetKindName;
  name: string;
  key: string;
}

export type AssetKindName = "agent" | "skill" | "guardrail";

/** The kinds a working copy holds. Kinds read from the instance come with a later release. */
const ASSET_KINDS: readonly AssetKindName[] = ["agent", "skill", "guardrail"];

function isAssetKindName(value: string): value is AssetKindName {
  return ASSET_KINDS.some((kind) => kind === value);
}

/**
 * The kinds one working copy holds. Guardrails are held only where `catalyst.yaml` names
 * their files, so a working copy from before them neither pulls nor prunes any.
 */
export function workingCopyKinds(
  manifest: Awaited<ReturnType<typeof readManifest>>
): readonly AssetKindName[] {
  return (manifest.guardrails ?? []).length > 0 ? ASSET_KINDS : [...CONFIG_ASSET_KINDS];
}

/** How many assets are read from the instance side by side in one pull. */
const PULL_CONCURRENCY = 8;

type AssetDefinition = { folderFiles?: SkillFolderFile[] } & (
  | { kind: "agent"; config: AgentConfig }
  | { kind: "skill"; config: SkillConfig }
  | { kind: "guardrail"; config: GuardrailDefinition }
);

/** One asset as the instance lists it: its place and its revision, without its content. */
export interface RemoteAsset {
  key: string;
  kind: AssetKindName;
  name: string;
  /** The id of the asset: what its revisions count. */
  id: string;
  revision: number;
  /** The listing marks the instance's default agent. */
  isDefault?: true;
  /** An agent's pending draft, as the listing names it to a holder of `agent.write`. */
  draft?: AgentDraftSummary;
}

/** A pending agent draft: its revision, the live revision it was written on, who and when. */
export type AgentDraftSummary = NonNullable<AssetSummary["agentDraft"]>;

/** Who wrote a draft last, in the words a person reads. */
/** What a write without `skill.publish` did (SKILL-LIVE-1). */
export function filedForApproval(subject: string, requestId: string, live: number): string {
  return `${subject}: not live. Filed for approval as request ${requestId}, because this key or account may not publish it; live revision ${live} is unchanged until a holder of skill.approve approves it in the Inbox.`;
}

export function formatDraftAuthor(author: AgentDraftSummary["author"]): string {
  if (author.release) return "a release push";
  const person =
    author.displayLabel ?? (author.userId === undefined ? "somebody" : "an account that is gone");
  return author.conversationId === undefined ? person : `${person} through the Build Agent`;
}

/** "draft revision 4 by Kai at 2026-10-17T12:00:00.000Z" */
export function formatDraft(draft: AgentDraftSummary): string {
  return `draft revision ${draft.revision} by ${formatDraftAuthor(draft.author)} at ${draft.updatedAt}`;
}

export type FetchedAsset = RemoteAsset & AssetDefinition;

export type LocalAsset = { key: string; name: string; contents: string } & AssetDefinition;

/**
 * The instance's config version and default agent. Only a reader of every agent and skill may
 * read them, so a working copy of one workspace reads neither and knows
 * only its assets.
 */
export async function readInstanceOverview(
  api: ConfigApi,
  instance: ResolvedInstance
): Promise<{ version?: number; defaultAgentName?: string }> {
  return holdsWholeInstance(instance) ? api.getOverview() : {};
}

/** What a batch of the working copy names as its place: its workspace, if it has one. */
export function batchScope(instance: ManifestInstance): { workspaceId?: string } {
  return instance.workspace === undefined ? {} : { workspaceId: instance.workspace };
}

/** A working copy of the instance's own assets as a whole: bound to no workspace. */
export function holdsWholeInstance(instance: ManifestInstance): boolean {
  return instance.workspace === undefined;
}

/**
 * The assets of the instance a working copy holds, of the kinds it holds. A skill that ships
 * with the platform is none of them, and neither is a guardrail of release config: a release
 * writes it, so no pull brings it, no diff shows it and no prune deletes it.
 */
export async function listRemoteAssets(
  api: ConfigApi,
  kinds: readonly AssetKindName[]
): Promise<Map<string, RemoteAsset>> {
  const assets = new Map<string, RemoteAsset>();
  for (const kind of kinds) {
    for (const asset of await api.listAssets(kind)) {
      if (asset.attributes?.origin === "release") continue;
      const key = `${kind}:${asset.name}`;
      assets.set(key, {
        key,
        kind,
        name: asset.name,
        id: asset.id,
        revision: asset.revision,
        ...(asset.isDefault ? { isDefault: true as const } : {}),
        ...(asset.agentDraft === undefined ? {} : { draft: asset.agentDraft })
      });
    }
  }
  return assets;
}

export async function fetchRemoteAsset(
  api: ConfigApi,
  kind: AssetKindName,
  name: string
): Promise<FetchedAsset | undefined> {
  let asset = await api.getAsset(kind, name);
  if (asset?.kind === "skill" && skillConfigSchema.parse(asset.config).files?.length) {
    asset = await api.getAsset(kind, name, true);
    if (!asset || asset.filesOmitted || asset.files === undefined)
      throw new Error(`The skill '${name}' cannot be read with all its files.`);
    for (const file of asset.files) {
      const bytes =
        file.base64 === undefined
          ? Buffer.from(file.text ?? "", "utf8")
          : Buffer.from(file.base64, "base64");
      if (sha256(bytes) !== file.sha256)
        throw new Error(
          `The file '${file.path}' did not arrive as the instance holds it (its SHA-256 differs). Pull again.`
        );
    }
  }
  return asset
    ? {
        ...readDefinition(
          { key: `${kind}:${name}`, kind, name, id: asset.id, revision: asset.revision },
          asset.config
        ),
        ...(asset.files === undefined
          ? {}
          : {
              folderFiles: asset.files.map((file) =>
                file.base64 === undefined
                  ? { path: file.path, text: file.text ?? "" }
                  : { path: file.path, base64: file.base64 }
              )
            })
      }
    : undefined;
}

/** A definition read with the schema of its kind, at the place and revision it was found. */
export function readDefinition(remote: RemoteAsset, config: unknown): FetchedAsset {
  const place = { key: remote.key, name: remote.name, id: remote.id, revision: remote.revision };
  switch (remote.kind) {
    case "agent":
      return { ...place, kind: "agent", config: agentConfigSchema.parse(config) };
    case "skill":
      return { ...place, kind: "skill", config: skillConfigSchema.parse(config) };
    case "guardrail":
      return { ...place, kind: "guardrail", config: guardrailAsFiles(config, remote.key) };
  }
}

/**
 * A guardrail as its files hold it. The CLI checks no more than that it is a definition with a
 * name, and the instance checks the rest. Written to files and read back, the definition is
 * the one a later read of the working copy finds, so a pull is no local edit.
 */
function guardrailAsFiles(config: unknown, source: string): GuardrailDefinition {
  if (!isRecord(config) || typeof config.name !== "string") {
    throw new Error(`The instance answered no guardrail definition for ${source}.`);
  }
  const files = serializeGuardrailFiles(config);
  return parseGuardrailFiles({
    yaml: files.yaml,
    ...(files.checkMd === undefined ? {} : { checkMd: files.checkMd }),
    source
  });
}

export function bundleOf(assets: readonly AssetDefinition[]): WorkingCopyBundle {
  return {
    agents: assets.flatMap((asset) => (asset.kind === "agent" ? [asset.config] : [])),
    skills: assets.flatMap((asset) => (asset.kind === "skill" ? [asset.config] : [])),
    skillFiles: Object.fromEntries(
      assets.flatMap((asset) =>
        asset.kind === "skill" && asset.folderFiles !== undefined
          ? [[asset.config.name, asset.folderFiles]]
          : []
      )
    ),
    guardrails: assets.flatMap((asset) => (asset.kind === "guardrail" ? [asset.config] : []))
  };
}

export function byKey<Entry extends { key: string }>(entry: Entry): [string, Entry] {
  return [entry.key, entry];
}

/** The local assets by key, or none where a local file cannot be read as its kind. */
export async function readLocalAssetsIfValid(
  workingDir: string,
  manifest: Awaited<ReturnType<typeof readManifest>>
): Promise<Map<string, LocalAsset>> {
  try {
    return new Map(assetEntries(await readWorkingCopy(workingDir, manifest)).map(byKey));
  } catch (error) {
    if (error instanceof WorkingCopyValidationError) {
      return new Map();
    }
    throw error;
  }
}

/** Runs `work` for every item, a few at a time, and answers in the order of the items. */
export async function mapConcurrently<Item, Result>(
  items: readonly Item[],
  work: (item: Item) => Promise<Result>
): Promise<Result[]> {
  const results = new Array<Result>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      const item = items[index];
      if (item !== undefined) {
        results[index] = await work(item);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PULL_CONCURRENCY, items.length) }, worker));
  return results;
}

export function parseOnlySelectors(values: string[] | undefined): ConfigAssetSelector[] {
  const selectors = new Map<string, ConfigAssetSelector>();
  for (const value of values ?? []) {
    const separator = value.indexOf(":");
    const kind = value.slice(0, separator);
    const name = value.slice(separator + 1);
    if (separator === -1 || !isAssetKindName(kind) || name.length === 0) {
      throw new Error(
        `Invalid --only value '${value}'. Use agent:<name>, skill:<name> or guardrail:<name>.`
      );
    }
    const key = `${kind}:${name}`;
    selectors.set(key, { kind, name, key });
  }
  return [...selectors.values()];
}

export function selectBundle(
  bundle: WorkingCopyBundle,
  selectors: ConfigAssetSelector[],
  requireMatches: boolean
): WorkingCopyBundle {
  if (selectors.length === 0) {
    return bundle;
  }
  const selectedKeys = new Set(selectors.map((selector) => selector.key));
  const selected = bundleOf(assetEntries(bundle).filter((asset) => selectedKeys.has(asset.key)));
  if (requireMatches) {
    const matched = new Set(assetEntries(selected).map((asset) => asset.key));
    const missing = selectors.filter((selector) => !matched.has(selector.key));
    if (missing.length > 0) {
      throw new Error(
        `Selected config ${missing.length === 1 ? "asset does" : "assets do"} not exist: ${missing.map((selector) => selector.key).join(", ")}.`
      );
    }
  }
  return selected;
}

export function assetEntries(bundle: WorkingCopyBundle): LocalAsset[] {
  return [
    ...bundle.agents.map((agent) => ({
      key: `agent:${agent.name}`,
      kind: "agent" as const,
      name: agent.name,
      contents: assetContents({ kind: "agent", config: agent }),
      config: agent
    })),
    ...bundle.skills.map((skill) => ({
      key: `skill:${skill.name}`,
      kind: "skill" as const,
      name: skill.name,
      folderFiles: bundle.skillFiles?.[skill.name],
      contents: assetContents({
        kind: "skill",
        config: skill,
        folderFiles: bundle.skillFiles?.[skill.name]
      }),
      config: skill
    })),
    ...bundle.guardrails.map((guardrail) => ({
      key: `guardrail:${guardrail.name}`,
      kind: "guardrail" as const,
      name: guardrail.name,
      contents: assetContents({ kind: "guardrail", config: guardrail }),
      config: guardrail
    }))
  ];
}

/** What an asset is compared and hashed as, whatever the formatting of its files. */
export function assetContents(asset: AssetDefinition): string {
  switch (asset.kind) {
    case "agent":
      return serializeAgentYaml(asset.config);
    case "skill":
      // Match the root serializer/parser, which trims surrounding Markdown whitespace.
      return JSON.stringify({
        ...canonicalizeSkillConfig(asset.config),
        ...(skillExtraHashes(asset) === undefined ? {} : { files: skillExtraHashes(asset) }),
        content: asset.config.content.trim()
      });
    case "guardrail": {
      // The instance stores `origin: asset` where a definition leaves it out, and a working
      // copy holds assets only, so the origin says nothing here.
      const { origin: _origin, ...definition } = asset.config;
      return JSON.stringify(sortKeys(definition));
    }
  }
}

/** The stable identity of non-resource bytes, independent of transport and media type. */
function skillExtraHashes(asset: AssetDefinition): Record<string, string> | undefined {
  if (asset.kind !== "skill") return undefined;
  const hashes = extraHashes(
    asset.folderFiles === undefined
      ? Object.fromEntries((asset.config.files ?? []).map((file) => [file.path, file.sha256]))
      : folderHashes(asset.folderFiles)
  );
  return Object.keys(hashes).length ? hashes : undefined;
}

/** The value with the keys of every object in it sorted, so the order of a file is no edit. */
// Baseline JSON.stringify orders numeric keys numerically and omits undefined fields; core canonicalJson does neither.
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortKeys(value[key])])
  );
}

export async function replaceSkillPackage(
  skillFilePath: string,
  skill: SkillConfig,
  provenance: AssetProvenance,
  files?: SkillFolderFile[]
): Promise<void> {
  // The canonical skills parent and target must be real directories. The working-copy
  // root may itself live below an OS alias, such as macOS /var -> /private/var.
  await refuseLinks(dirname(dirname(skillFilePath)), false);
  await refuseLinks(dirname(skillFilePath));
  if (
    files?.some((file) =>
      [".catalyst-state.json", ".catalyst-skill.json"].includes(basename(file.path))
    )
  )
    throw new Error("The instance named a reserved skill state file.");
  await replaceFolder(dirname(skillFilePath), `skill package '${skill.name}'`, (directory) =>
    files === undefined
      ? writeSkillPackage(directory, skill, provenance)
      : writeFolderFiles(
          directory,
          files.map((file) => ({
            ...file,
            sha256: sha256(fileBytes(file)),
            bytes: fileBytes(file).length,
            contentType: "application/octet-stream"
          }))
        ).then(() => undefined)
  );
}

/**
 * Writes the folder of one guardrail in place of the one there, so a `check.md` of an earlier
 * pull does not survive a check that holds none.
 */
export async function replaceGuardrailFolder(
  guardrailFilePath: string,
  guardrail: GuardrailDefinition
): Promise<void> {
  await replaceFolder(
    dirname(guardrailFilePath),
    `guardrail '${guardrail.name}'`,
    async (directory) => {
      const written = serializeGuardrailFiles(guardrail);
      await mkdir(directory, { recursive: true });
      await writeFile(resolve(directory, GUARDRAIL_FILE), written.yaml, "utf8");
      if (written.checkMd !== undefined) {
        await writeFile(resolve(directory, GUARDRAIL_CHECK_FILE), written.checkMd, "utf8");
      }
    }
  );
}

/**
 * Writes a folder beside the target and moves it into place, and the previous one back where
 * the move fails: a reader never finds half of either.
 */
async function replaceFolder(
  targetDirectory: string,
  label: string,
  write: (directory: string) => Promise<void>
): Promise<void> {
  const parentDirectory = dirname(targetDirectory);
  await mkdir(parentDirectory, { recursive: true });
  const temporaryDirectory = await mkdtemp(
    resolve(parentDirectory, `.${basename(targetDirectory)}.pull-`)
  );
  const backupDirectory = `${temporaryDirectory}.previous`;
  let previousMoved = false;

  try {
    await write(temporaryDirectory);
    try {
      await rename(targetDirectory, backupDirectory);
      previousMoved = true;
    } catch (error) {
      if (!isNodeError(error) || error.code !== "ENOENT") {
        throw error;
      }
    }

    try {
      await rename(temporaryDirectory, targetDirectory);
    } catch (error) {
      if (previousMoved) {
        try {
          await rename(backupDirectory, targetDirectory);
          previousMoved = false;
        } catch (restoreError) {
          throw new AggregateError([error, restoreError], `Failed to install and restore ${label}`);
        }
      }
      throw error;
    }

    if (previousMoved) {
      await rm(backupDirectory, { recursive: true, force: true });
      previousMoved = false;
    }
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

async function writeSkillPackage(
  directory: string,
  skill: SkillConfig,
  provenance: AssetProvenance
): Promise<void> {
  await mkdir(directory, { recursive: true });
  await writeFile(
    resolve(directory, "SKILL.md"),
    serializeSkillMarkdown(skill, provenance),
    "utf8"
  );
  for (const resource of skill.resources ?? []) {
    const resourcePath = resolveSkillResourceTarget(directory, resource.path);
    await mkdir(dirname(resourcePath), { recursive: true });
    await writeFile(resourcePath, resource.content, "utf8");
  }
}

export function resolveSkillResourceTarget(skillDirectory: string, resourcePath: string): string {
  if (/^[A-Za-z]:/u.test(resourcePath) || /[\u0000-\u001f\u007f]/u.test(resourcePath)) {
    throw new Error(`Skill resource path must stay within its package: ${resourcePath}`);
  }
  const target = resolve(skillDirectory, resourcePath);
  const relativeTarget = relative(skillDirectory, target);
  if (
    relativeTarget === "" ||
    isAbsolute(relativeTarget) ||
    relativeTarget === ".." ||
    relativeTarget.startsWith(`..${sep}`)
  ) {
    throw new Error(`Skill resource path must stay within its package: ${resourcePath}`);
  }
  return target;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function commandEnv(options: ConfigCommandOptions): ConfigCliEnv {
  return readConfigCliEnv(options.env);
}

/**
 * A client of the instance, signed in with `CATALYST_API_KEY` where it is set and otherwise
 * with the key `catalyst login` saved for the instance's origin.
 */
/**
 * Signs in to the instance. A working copy's commands pass its instance, so a root bound to a
 * workspace reads and writes what that workspace owns.
 */
export async function connectApi(
  url: string,
  options: ConfigCommandOptions,
  bound: Pick<ResolvedInstance, "workspace"> = {}
) {
  const apiKey =
    commandEnv(options).CATALYST_API_KEY ||
    (await readStoredCredential(commandEnv(options), url))?.apiKey;
  if (!apiKey) {
    throw new Error(
      `Not logged in to ${credentialOrigin(url)}. Run 'catalyst login --instance ${url}', or set CATALYST_API_KEY to a key provisioned for automation.`
    );
  }
  return createConfigApi({
    baseUrl: url,
    apiKey,
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(bound.workspace === undefined ? {} : { workspaceId: bound.workspace })
  });
}

/** The selected instance and the workspace its working copy is bound to. */
export async function openInstance(
  options: ConfigCommandOptions
): Promise<{ api: ConfigApi; workspace: string | undefined; url: string }> {
  const manifest = await readManifestIfPresent(resolveWorkingDir(options));
  const instance = await resolveInstance(manifest, options);
  return {
    api: await connectApi(instance.url, options),
    workspace: instance.workspace,
    url: instance.url
  };
}

export { assetHash };

export interface RecordedRevision {
  id: string;
  revision: number;
  draftRevision?: number | null;
  draftPushed?: true;
}

export async function recordBaseline(
  workingDir: string,
  instanceKey: string,
  version: number,
  bundle: WorkingCopyBundle,
  /**
   * The asset each written or pulled definition is, and the revision it is at; for an agent
   * also the draft revision seen, and whether the content recorded is that pushed draft's.
   */
  revisions: Record<string, RecordedRevision> | undefined,
  fullPull: boolean,
  defaultAgentName?: string | null,
  /** The assets that are deleted on the instance, each with the revision of its delete. */
  tombstones: Record<string, DeletedAssetBaseline | undefined> = {}
): Promise<void> {
  const path = resolve(workingDir, STATE_FILENAME);
  const state = await readStateFile(path);
  const previous = state.instances[instanceKey];
  const baseline: InstanceBaseline = {
    ...previous,
    lastPulledVersion: fullPull ? version : (previous?.lastPulledVersion ?? version)
  };
  if (revisions !== undefined) {
    baseline.assets = fullPull ? {} : { ...previous?.assets };
    for (const asset of assetEntries(bundle)) {
      const written = revisions[asset.key];
      if (written !== undefined) {
        baseline.assets[asset.key] = {
          ...written,
          canonicalFormVersion: CANONICAL_FORM_VERSION,
          hash: assetHash(asset.contents),
          ...(asset.folderFiles === undefined ? {} : { files: folderHashes(asset.folderFiles) })
        };
      }
    }
    const deleted: Record<string, DeletedAssetBaseline> = fullPull ? {} : { ...previous?.deleted };
    for (const key of Object.keys(baseline.assets)) {
      delete deleted[key];
    }
    for (const [key, revision] of Object.entries(tombstones)) {
      delete baseline.assets[key];
      if (revision !== undefined) deleted[key] = revision;
    }
    if (Object.keys(deleted).length > 0) {
      baseline.deleted = deleted;
    } else {
      delete baseline.deleted;
    }
  } else if (fullPull) {
    delete baseline.assets;
  }
  if (defaultAgentName !== undefined) {
    baseline.defaultAgentName = defaultAgentName;
  }
  await writeStateFile(path, { instances: { ...state.instances, [instanceKey]: baseline } });
}

export function resolveWorkingDir(options: ConfigCommandOptions): string {
  return resolve(options.cwd, options.dir ?? ".");
}

function setUnique(files: Map<string, string>, path: string, contents: string): void {
  if (files.has(path)) {
    throw new Error(`Duplicate local config asset path: ${path}`);
  }
  files.set(path, contents);
}

export function byName(left: { name: string }, right: { name: string }): number {
  return left.name.localeCompare(right.name);
}

export function formatCount(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

/** How many assets of each kind a bundle holds. Guardrails are named where it holds some. */
export function formatCounts(bundle: WorkingCopyBundle): string {
  return [
    formatCount(bundle.agents.length, "agent"),
    formatCount(bundle.skills.length, "skill"),
    ...(bundle.guardrails.length > 0 ? [formatCount(bundle.guardrails.length, "guardrail")] : [])
  ].join(", ");
}

export function formatCommandError(error: unknown): string {
  if (error instanceof WorkingCopyValidationError) {
    return `Local validation failed:\n${error.issues
      .map((issue) => `- ${issue.file}${issue.path ? ` (${issue.path})` : ""}: ${issue.message}`)
      .join("\n")}`;
  }
  if (error instanceof ConfigApiError) {
    const reason = isRecord(error.details) ? error.details.reason : undefined;
    if (reason === BODY_TOO_LARGE_REASON) {
      return "The request is larger than the instance accepts in one call. Push in parts with --only.";
    }
    if (error.status === 404 && reason === UNKNOWN_OPERATION_REASON) {
      return "This instance does not serve the asset operations this CLI uses. Upgrade the instance, or use the CLI of its release.";
    }
    const hint = keyScopeHint(error);
    return `${error.code ? `${error.code}: ` : ""}${error.message}${hint ? `\n${hint}` : ""}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * What to do where the instance refused a call because the key does not carry a right its
 * owner holds (`outside_key_scope`): a key carries only the rights ticked when it was issued,
 * so a right given to its owner since then is missing from it, and a new key carries it.
 * Nothing for any other refusal.
 */
export function keyScopeHint(error: ConfigApiError): string | undefined {
  const details = isRecord(error.details) ? error.details : undefined;
  if (error.status !== 403 || details?.reason !== "outside_key_scope") return undefined;
  if (details.action === "module_operation.call")
    return "Create a new key with Business module functions checked in Settings > API keys, or select it when confirming catalyst login.";
  const right = typeof details.action === "string" ? ` '${details.action}'` : "";
  return `Your account holds the right${right}, but this API key does not carry it: a key carries only the rights ticked when it was issued, so a right you were given after that is missing from it. Run 'catalyst login' and confirm a new key with the right ticked; it replaces the saved key. Where CATALYST_API_KEY is set, create a new key in Settings > API keys and set that instead.`;
}

export { isRecord } from "@work-shape/catalyst-asset-schemas";

export function writeOutput(options: ConfigCommandOptions, text: string): void {
  (options.stdout ?? ((value) => process.stdout.write(value)))(`${text}\n`);
}

export function writeError(options: ConfigCommandOptions, text: string): void {
  (options.stderr ?? ((value) => process.stderr.write(value)))(`${text}\n`);
}
