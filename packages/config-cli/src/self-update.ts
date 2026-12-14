import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join, posix, win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { RELEASE_VERSION } from "@work-shape/catalyst-api-contract";
import {
  type ConfigCliEnv,
  environmentUpdatedFrom,
  environmentWith,
  readConfigCliEnv
} from "./env";
import { processStdinRead } from "./input";
import { CliVersionError, older, releaseVersionOf } from "./instance-output";

/** The package that is installed. Fixed: nothing the instance answers names another. */
const PACKAGE = "@work-shape/catalyst-cli";
/**
 * The longest an install may take before it counts as failed: short enough that an agent's
 * call, often stopped after two minutes, still gets the error when the registry is unreachable.
 */
const INSTALL_TIMEOUT_MS = 90_000;

interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** What the self-update touches of the computer. Tests pass one that touches nothing. */
export interface SelfUpdateHost {
  /** The arguments of the command, run again after the update. */
  argv: readonly string[];
  env: ConfigCliEnv;
  platform: NodeJS.Platform;
  execPath: string;
  /** The folder of the package this process runs from. */
  packageRoot: string;
  exists: (path: string) => boolean;
  readText: (path: string) => string | undefined;
  realpath: (path: string) => string;
  /** Whether the entry at the path is a symbolic link, as `npm link` leaves one. */
  isLink: (path: string) => boolean;
  /**
   * Runs a program without a shell and captures its output; with `againFrom`, the command run
   * again, on the terminal, told the version it was updated from.
   */
  run: (file: string, args: readonly string[], options: { againFrom?: string }) => Ran;
  /**
   * Runs the work while no other `catalyst` process updates this install: an agent often runs
   * several commands at once, and two npm installs of one package at once can break it.
   */
  exclusive: <T>(work: () => T) => T;
  /**
   * Why the update to the version in the background failed, kept for the commands after it;
   * `write` with no reason forgets it.
   */
  backgroundFailure: {
    read: (version: string) => string | undefined;
    write: (version: string, reason?: string) => void;
  };
  /** Starts a program that outlives this process, with these variables added to its own. */
  startDetached: (file: string, args: readonly string[], env: Record<string, string>) => void;
  stderr: (text: string) => void;
  exit: (code: number) => never;
}

function isSet(value: string | undefined): boolean {
  return value !== undefined && value !== "" && value !== "0" && value.toLowerCase() !== "false";
}

/**
 * No CI, no opt-out, and not already the command run again. With or without a terminal: most
 * commands are run by a coding agent, which has none.
 */
function mayUpdateItself(env: ConfigCliEnv): boolean {
  return (
    !isSet(env.CATALYST_NO_AUTO_UPDATE) &&
    !isSet(env.CI) &&
    env.CATALYST_CLI_UPDATED_FROM === undefined
  );
}

type Installation =
  | { kind: "project"; folder: string; command: string }
  | { kind: "pnpm-global"; command: string }
  | { kind: "runner"; command: string }
  | { kind: "elsewhere" };

/** An argument as a shell takes it back: quoted where it holds more than plain characters. */
function shellArgument(argument: string, platform: NodeJS.Platform): string {
  // `,` and `@` mean something to PowerShell, so they are quoted too.
  if (/^[A-Za-z0-9_./:=%+-]+$/u.test(argument)) return argument;
  // PowerShell's single quotes double a quote inside; a POSIX shell closes and reopens them.
  const quote = platform === "win32" ? "''" : "'\\''";
  return `'${argument.replaceAll("'", quote)}'`;
}

/**
 * A CLI that a project installed: the folder before the first `node_modules` of its path holds
 * a `package.json`. Answers the command that installs the version there with the project's
 * package manager. A run of npx or pnpm dlx has no install to update: it answers the same
 * command run with the version.
 */
function projectInstallation(host: SelfUpdateHost, version: string): Installation {
  const path = host.platform === "win32" ? win32 : posix;
  const parts = host.packageRoot.split(path.sep);
  const first = parts.indexOf("node_modules");
  const spec = `${PACKAGE}@${version}`;
  const runner = parts.includes("_npx") ? "npx" : parts.includes("dlx") ? "pnpm dlx" : undefined;
  if (runner !== undefined) {
    const args = host.argv.map((argument) => shellArgument(argument, host.platform));
    return { kind: "runner", command: [runner, spec, ...args].join(" ") };
  }
  if (first <= 0) return { kind: "elsewhere" };
  // pnpm keeps its global packages in a project of its own: <pnpm home>/global/<n>/.
  if (parts[first - 2] === "global" && /^[0-9]+$/u.test(parts[first - 1] ?? "")) {
    return { kind: "pnpm-global", command: `pnpm add --global ${spec}` };
  }
  const folder = parts.slice(0, first).join(path.sep) || path.sep;
  if (!host.exists(path.join(folder, "package.json"))) return { kind: "elsewhere" };
  const command = host.exists(path.join(folder, "pnpm-lock.yaml"))
    ? `pnpm add --save-exact ${spec}`
    : host.exists(path.join(folder, "yarn.lock"))
      ? `yarn add --exact ${spec}`
      : `npm install --save-exact ${spec}`;
  return { kind: "project", folder, command };
}

/**
 * How to run npm without a shell: the npm that ships with this Node, run by this Node, which
 * also covers Windows, where `npm.cmd` cannot be started without one. Elsewhere `npm` on PATH.
 */
export function npmCommand(host: SelfUpdateHost): { file: string; args: string[] } | undefined {
  const path = host.platform === "win32" ? win32 : posix;
  const bin = path.dirname(host.execPath);
  const script = [
    path.join(bin, "node_modules", "npm", "bin", "npm-cli.js"),
    path.join(bin, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")
  ].find((candidate) => host.exists(candidate));
  if (script) return { file: host.execPath, args: [script] };
  return host.platform === "win32" ? undefined : { file: "npm", args: [] };
}

function lastErrorLine(output: string): string {
  const lines = output
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  // npm's first error line names the cause; its last only points at the log.
  const line =
    lines.find((entry) => /^npm (?:error|ERR!)/u.test(entry) && !/complete log/u.test(entry)) ??
    lines.at(-1);
  return line === undefined ? "npm gave no reason" : line.slice(0, 200);
}

const manifestSchema = z.object({
  version: z.string().optional(),
  bin: z.object({ catalyst: z.string().optional() }).optional()
});

/** The version and entry of the package now installed at this CLI's folder. */
function installedVersion(host: SelfUpdateHost): { version?: string; bin?: string } {
  const path = host.platform === "win32" ? win32 : posix;
  let parsed: unknown;
  try {
    parsed = JSON.parse(host.readText(path.join(host.packageRoot, "package.json")) ?? "{}");
  } catch {
    return {};
  }
  const manifest = manifestSchema.safeParse(parsed);
  if (!manifest.success) return {};
  return {
    ...(manifest.data.version === undefined ? {} : { version: manifest.data.version }),
    ...(manifest.data.bin?.catalyst === undefined ? {} : { bin: manifest.data.bin.catalyst })
  };
}

/**
 * The npm that manages this CLI's global install, where this CLI is that install. Only it is
 * ever replaced: a project's copy, a run of npx and a checkout `npm link` points at stay.
 */
function globalNpm(host: SelfUpdateHost): { file: string; args: string[] } | undefined {
  const npm = npmCommand(host);
  if (npm === undefined) return undefined;
  const path = host.platform === "win32" ? win32 : posix;
  const root = host.run(npm.file, [...npm.args, "root", "--global"], {});
  const globalRoot = root.status === 0 ? root.stdout.trim() : "";
  const globalPackage = path.join(globalRoot, ...PACKAGE.split("/"));
  try {
    return globalRoot !== "" &&
      !host.isLink(globalPackage) &&
      host.realpath(globalPackage) === host.realpath(host.packageRoot)
      ? npm
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Installs the version globally while no other command of this install does; answers why it
 * failed, or nothing once the version is installed.
 */
function installRelease(
  host: SelfUpdateHost,
  npm: { file: string; args: string[] },
  version: string
): string | undefined {
  return host.exclusive(() => {
    // A command run at the same time may have installed it while this one waited.
    if (installedVersion(host).version === version) return undefined;
    const install = host.run(
      npm.file,
      [
        ...npm.args,
        "install",
        "--global",
        "--no-fund",
        "--no-audit",
        "--loglevel=error",
        "--fetch-timeout=30000",
        "--fetch-retries=1",
        `${PACKAGE}@${version}`
      ],
      {}
    );
    return install.status === 0 && installedVersion(host).version === version
      ? undefined
      : lastErrorLine(`${install.stdout}\n${install.stderr}`);
  });
}

/** The entry of the package installed at this CLI's folder, never a path outside it. */
function installedEntry(host: SelfUpdateHost): string | undefined {
  const path = host.platform === "win32" ? win32 : posix;
  const entry = path.resolve(host.packageRoot, installedVersion(host).bin ?? "dist/index.js");
  return entry.startsWith(host.packageRoot + path.sep) ? entry : undefined;
}

/**
 * On a CLI that does not match its instance's contract: installs the instance's version of the
 * CLI where this one is installed globally and runs the same command again, once, with one line
 * saying so, at a terminal or not. Answers the error to report where it did not: today's, for a
 * project's CLI the project's install command, for a run of npx or pnpm dlx the same command
 * run with the instance's version.
 */
export function updateToServerVersion(
  mismatch: CliVersionError,
  host: SelfUpdateHost
): CliVersionError {
  const version = releaseVersionOf(mismatch.serverVersion);
  if (version === undefined) return mismatch;
  const project = projectInstallation(host, version);
  if (project.kind !== "elsewhere") {
    return new CliVersionError(
      mismatch.cliVersion,
      mismatch.serverVersion,
      project.kind === "project"
        ? `in ${project.folder} run: ${project.command}`
        : `run: ${project.command}`
    );
  }
  // Only ever forward: an older version on an instance's word stays the person's decision.
  if (!older(mismatch.cliVersion, version)) return mismatch;
  if (!mayUpdateItself(host.env)) return mismatch;
  const npm = globalNpm(host);
  if (npm === undefined) return mismatch;

  host.stderr(
    `The instance runs ${version}; updating ${PACKAGE} from ${mismatch.cliVersion} to ${version} and running the command again.\n`
  );
  const failure = installRelease(host, npm, version);
  if (failure !== undefined) {
    host.stderr(`Could not install ${PACKAGE}@${version}: ${failure}\n`);
    return mismatch;
  }
  const entry = installedEntry(host);
  if (entry === undefined) return mismatch;
  const again = host.run(host.execPath, [entry, ...host.argv], {
    againFrom: mismatch.cliVersion
  });
  return host.exit(again.status ?? 1);
}

/**
 * On an instance of a newer release that speaks this CLI's contract: the command goes on, with
 * one line. A global install updates itself in a process of its own, so that the next command
 * runs the instance's release; any other install is told its one command.
 */
export function noticeNewerSameContract(
  cliVersion: string,
  serverVersion: string,
  host: SelfUpdateHost
): void {
  const version = releaseVersionOf(serverVersion);
  if (version === undefined) return;
  const still = `The instance runs ${version}; this CLI ${cliVersion} still works with it`;
  const project = projectInstallation(host, version);
  if (project.kind !== "elsewhere") {
    const where =
      project.kind === "project"
        ? `to update, in ${project.folder} run`
        : project.kind === "runner"
          ? "next time run"
          : "to update run";
    host.stderr(`${still}; ${where}: ${project.command}\n`);
    return;
  }
  const manual = `npm install --global ${PACKAGE}@${version}`;
  const failed = host.backgroundFailure.read(version);
  if (failed !== undefined) {
    host.stderr(`${still}; updating it failed (${failed}); to update run: ${manual}\n`);
    return;
  }
  const entry = installedEntry(host);
  if (mayUpdateItself(host.env) && entry !== undefined && globalNpm(host) !== undefined) {
    host.stderr(`${still}; updating ${PACKAGE} to ${version} in the background.\n`);
    host.startDetached(host.execPath, [entry], { CATALYST_CLI_BACKGROUND_UPDATE: version });
    return;
  }
  host.stderr(`${still}; to update run: ${manual}\n`);
}

/**
 * The process `noticeNewerSameContract` starts: installs the version where this CLI is
 * installed globally, then lets the new version refresh the skills `catalyst setup` wrote.
 * Says nothing itself: a failure is kept for the next command to report.
 */
export function updateInBackground(version: string, host: SelfUpdateHost = processHost([])): void {
  const release = releaseVersionOf(version);
  if (release === undefined || !older(RELEASE_VERSION, release)) return;
  if (!mayUpdateItself(host.env)) return;
  const npm = globalNpm(host);
  if (npm === undefined) return;
  const failure = installRelease(host, npm, release);
  // Kept, so that the next commands say why and name the command instead of trying again.
  host.backgroundFailure.write(release, failure);
  if (failure !== undefined) return;
  const entry = installedEntry(host);
  if (entry !== undefined)
    host.run(host.execPath, [entry, "--version"], { againFrom: RELEASE_VERSION });
}

interface SelfUpdateState {
  host: SelfUpdateHost;
  /** Set once an answer of the instance passed the version check. */
  answered: boolean;
  attempt?: Promise<CliVersionError>;
  /** Set once the command said that a newer release of its contract runs. */
  noticed?: boolean;
}

let state: SelfUpdateState | undefined;

/** Called by `instanceFetch` for every answer of the instance that passed the version check. */
export function onInstanceAnswer(): void {
  if (state) state.answered = true;
}

/**
 * Called by `instanceFetch` on a version mismatch. Only the command's first answer can update:
 * after one answer passed, the command may have changed something, and running it again could
 * do that twice, so a later mismatch is today's error. Without `enableSelfUpdate`, as for every
 * caller of `runCli` but the `catalyst` command itself, it answers the mismatch unchanged.
 */
export function onCliVersionMismatch(mismatch: CliVersionError): Promise<CliVersionError> {
  const active = state;
  if (active === undefined || active.answered) return Promise.resolve(mismatch);
  active.attempt ??= Promise.resolve().then(() => updateToServerVersion(mismatch, active.host));
  return active.attempt;
}

/** Called by `instanceFetch` on an answer of a newer release of this CLI's contract. */
export function onNewerSameContract(serverVersion: string): void {
  const active = state;
  if (active === undefined || active.noticed === true) return;
  active.noticed = true;
  noticeNewerSameContract(RELEASE_VERSION, serverVersion, active.host);
}

/**
 * Turns the self-update on for this process, the `catalyst` command run with `argv`, and
 * answers how to turn it off. Tests pass the host.
 */
export function enableSelfUpdate(
  argv: readonly string[],
  host: SelfUpdateHost = processHost(argv)
): () => void {
  const enabled: SelfUpdateState = { host, answered: false };
  state = enabled;
  return () => {
    if (state === enabled) state = undefined;
  };
}

function installedPackageRoot(): string {
  return realpathSync(fileURLToPath(new URL("..", import.meta.url))).replace(/[\\/]$/u, "");
}

function processHost(argv: readonly string[]): SelfUpdateHost {
  const packageRoot = installedPackageRoot();
  const failedFile = updateFile(packageRoot, "failed");
  return {
    argv,
    env: readConfigCliEnv(),
    platform: process.platform,
    execPath: process.execPath,
    packageRoot,
    exists: existsSync,
    readText: (path) => {
      try {
        return readFileSync(path, "utf8");
      } catch {
        return undefined;
      }
    },
    realpath: realpathSync,
    isLink: (path) => {
      try {
        return lstatSync(path).isSymbolicLink();
      } catch {
        return false;
      }
    },
    run: (file, args, options) => {
      // Input the command read before its first request is gone: the command run again gets it.
      const input = options.againFrom === undefined ? undefined : processStdinRead();
      const result = spawnSync(file, args, {
        shell: false,
        windowsHide: true,
        ...(options.againFrom !== undefined
          ? {
              stdio: [input === undefined ? "inherit" : "pipe", "inherit", "inherit"],
              ...(input === undefined ? {} : { input }),
              env: environmentUpdatedFrom(options.againFrom)
            }
          : { encoding: "utf8", timeout: INSTALL_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024 })
      });
      return {
        status: result.status,
        stdout: typeof result.stdout === "string" ? result.stdout : "",
        stderr: typeof result.stderr === "string" ? result.stderr : ""
      };
    },
    exclusive: (work) => {
      const release = lockInstall(packageRoot);
      try {
        return work();
      } finally {
        release();
      }
    },
    backgroundFailure: {
      read: (version) => {
        try {
          const [failed, ...reason] = readFileSync(failedFile, "utf8").split("\n");
          return failed === version ? reason.join(" ").trim() || "npm gave no reason" : undefined;
        } catch {
          return undefined;
        }
      },
      write: (version, reason) => {
        try {
          if (reason === undefined) rmSync(failedFile, { force: true });
          else writeFileSync(failedFile, `${version}\n${reason}\n`);
        } catch {
          // Without the note the next command tries again.
        }
      }
    },
    startDetached: (file, args, env) => {
      try {
        spawn(file, args, {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
          env: environmentWith(env)
        }).unref();
      } catch {
        // The next command tries again.
      }
    },
    stderr: (text) => process.stderr.write(text),
    exit: (code) => process.exit(code)
  };
}

function errorCode(error: unknown): unknown {
  return error instanceof Error && "code" in error ? error.code : undefined;
}

/** Whether the lock is held, gone (released since), or stale: its process ended or it is too old. */
function lockHolder(lock: string): "held" | "gone" | "stale" {
  try {
    if (Date.now() - statSync(lock).mtimeMs > INSTALL_TIMEOUT_MS) return "stale";
    const pid = Number(readFileSync(lock, "utf8"));
    if (!Number.isInteger(pid) || pid <= 0) return "held";
    process.kill(pid, 0);
    return "held";
  } catch (error) {
    const code = errorCode(error);
    if (code === "ENOENT") return "gone";
    // EPERM: the process lives, under another user.
    return code === "EPERM" ? "held" : "stale";
  }
}

/**
 * Takes a lock file of this install in the temporary folder, waiting while a live process holds
 * it; one whose process ended or that is older than an install may take is taken over. Past
 * the longest wait the update goes ahead without it. Answers how to release it.
 */
/** A file of the update of this install in the temporary folder: its lock, or its failure. */
function updateFile(packageRoot: string, suffix: "lock" | "failed"): string {
  const id = createHash("sha256").update(packageRoot).digest("hex").slice(0, 16);
  return join(tmpdir(), `catalyst-cli-update-${id}.${suffix}`);
}

/**
 * Waits while another process updates this install, so that a command started meanwhile
 * never loads a package npm is replacing.
 */
export function waitForUpdateInProgress(): void {
  const lock = updateFile(installedPackageRoot(), "lock");
  const deadline = Date.now() + INSTALL_TIMEOUT_MS + 15_000;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  while (Date.now() < deadline && lockHolder(lock) === "held") Atomics.wait(pause, 0, 0, 250);
}

function lockInstall(packageRoot: string): () => void {
  const lock = updateFile(packageRoot, "lock");
  const deadline = Date.now() + INSTALL_TIMEOUT_MS + 15_000;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  while (Date.now() < deadline) {
    try {
      const file = openSync(lock, "wx");
      writeSync(file, String(process.pid));
      closeSync(file);
      return () => rmSync(lock, { force: true });
    } catch (error) {
      if (errorCode(error) !== "EEXIST") return () => undefined;
      const holder = lockHolder(lock);
      if (holder === "gone") continue;
      if (holder === "stale") {
        // Renamed first, so that of the commands that found it stale only one removes it.
        const taken = `${lock}.${String(process.pid)}`;
        try {
          renameSync(lock, taken);
          rmSync(taken, { force: true });
        } catch {
          // Another command took it over first.
        }
        continue;
      }
      Atomics.wait(pause, 0, 0, 250);
    }
  }
  return () => undefined;
}
