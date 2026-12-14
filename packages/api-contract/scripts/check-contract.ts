// Holds the generated document against the document of the newest final release that has
// paths under the version prefix, and fails on a change that breaks a caller of that release.
// Every release is published, so a release's document is read from its package on the registry.
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  API_VERSION_PREFIX,
  findBreakingChanges,
  selectContractBaseline,
  type ReleasedDocument
} from "../src/index";
import { z } from "zod";
import { artifactPath, generateArtifact } from "./openapi-artifact";

const packageDir = dirname(artifactPath);
const manifest = z
  .object({ name: z.string(), version: z.string(), catalystContractRevision: z.number().int() })
  .parse(JSON.parse(await readFile(join(packageDir, "package.json"), "utf8")));

function npm(args: string[]): unknown {
  return JSON.parse(
    execFileSync("npm", [...args, "--json"], {
      cwd: packageDir,
      encoding: "utf8",
      maxBuffer: 64 << 20
    })
  );
}

/** Orders two versions by major, minor and patch; a prerelease counts as its final release. */
function compare(left: string, right: string): number {
  const core = (version: string) => (version.split("-")[0] ?? "").split(".").map(Number);
  const [a, b] = [core(left), core(right)];
  const part = [0, 1, 2].find((index) => a[index] !== b[index]);
  return part === undefined ? 0 : (a[part] ?? 0) - (b[part] ?? 0);
}

/** Final releases (1.2.3) up to this package's own version, newest first. */
function releaseVersions(): string[] {
  const versions = z
    .union([z.string(), z.array(z.string())])
    .parse(npm(["view", manifest.name, "versions"]));
  return [versions]
    .flat()
    .filter((version) => /^\d+\.\d+\.\d+$/u.test(version))
    .filter((version) => compare(version, manifest.version) <= 0)
    .sort((left, right) => compare(right, left));
}

/** The document a release's package ships; none for a release from before it shipped one. */
async function releasedDocument(version: string): Promise<ReleasedDocument[]> {
  const directory = await mkdtemp(join(tmpdir(), "catalyst-contract-"));
  try {
    // A registry that cannot be reached fails the check rather than pass it unchecked.
    const [packed] = z
      .tuple([z.object({ filename: z.string() })])
      .parse(npm(["pack", `${manifest.name}@${version}`, "--pack-destination", directory]));
    const tarball = join(directory, packed.filename);
    const tar = (args: string[]) =>
      execFileSync("tar", args, { encoding: "utf8", maxBuffer: 64 << 20 });
    // A release from before the package shipped the document; a broken download still fails.
    if (!tar(["-tzf", tarball]).split("\n").includes("package/openapi.json")) return [];
    const text = tar(["-xzOf", tarball, "package/openapi.json"]);
    const document: unknown = JSON.parse(text);
    return [{ tag: `v${version}`, document }];
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** SemVer precedence of two release versions, prereleases included. */
function precedence(left: string, right: string): number {
  const parts = (version: string) => {
    const [core = "", pre] = version.split("+")[0]?.split(/-(.*)/su) ?? [];
    return { core: core.split(".").map(Number), pre: pre?.split(".") };
  };
  const [a, b] = [parts(left), parts(right)];
  const index = [0, 1, 2].find((at) => a.core[at] !== b.core[at]);
  if (index !== undefined) return (a.core[index] ?? 0) - (b.core[index] ?? 0);
  if (!a.pre || !b.pre) return a.pre ? -1 : b.pre ? 1 : 0;
  for (let at = 0; at < Math.max(a.pre.length, b.pre.length); at += 1) {
    const [x, y] = [a.pre[at], b.pre[at]];
    if (x === y) continue;
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    const [numericX, numericY] = [/^\d+$/u.test(x), /^\d+$/u.test(y)];
    if (numericX && numericY) return Number(x) - Number(y);
    if (numericX !== numericY) return numericX ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

/**
 * The newest published release, up to this package's own version, that speaks this contract
 * revision. A CLI of it accepts a server of this revision, so this document must serve it.
 */
function newestReleaseOfRevision(): string | undefined {
  const versions = [
    z.union([z.string(), z.array(z.string())]).parse(npm(["view", manifest.name, "versions"]))
  ]
    .flat()
    .filter((version) => precedence(version, manifest.version) <= 0);
  if (versions.length === 0) return undefined;
  // One entry per version: a string where the release has no revision, else an object.
  const entry = z.union([
    z.string(),
    z.object({ version: z.string(), catalystContractRevision: z.number().optional() })
  ]);
  const entries = [
    z
      .union([entry, z.array(entry)])
      .parse(
        npm([
          "view",
          `${manifest.name}@${versions.join(" || ")}`,
          "version",
          "catalystContractRevision"
        ])
      )
  ].flat();
  return entries
    .flatMap((item) =>
      typeof item !== "string" &&
      item.catalystContractRevision === manifest.catalystContractRevision
        ? [item.version]
        : []
    )
    .sort((left, right) => precedence(right, left))[0];
}

const current: unknown = JSON.parse(generateArtifact());

const revisionRelease = newestReleaseOfRevision();
const revisionDocument =
  revisionRelease === undefined ? undefined : (await releasedDocument(revisionRelease))[0];
if (revisionDocument) {
  const findings = findBreakingChanges(revisionDocument.document, current);
  if (findings.length > 0) {
    console.error(
      `[check:contract] breaking changes against ${revisionDocument.tag}, which speaks contract revision ${manifest.catalystContractRevision}:`
    );
    for (const finding of findings) console.error(`  ${finding}`);
    console.error(
      `[check:contract] a CLI of that release accepts this server while the revision is the same; keep the change compatible, or raise catalystContractRevision in packages/api-contract/package.json to ${manifest.catalystContractRevision + 1} so that such a CLI updates before it runs`
    );
    process.exit(1);
  }
  console.log(
    `[check:contract] no breaking change against ${revisionDocument.tag}, the newest release of contract revision ${manifest.catalystContractRevision}`
  );
} else {
  console.log(
    `[check:contract] no published release speaks contract revision ${manifest.catalystContractRevision} yet; nothing to hold it against`
  );
}

const versions = releaseVersions();
let baseline: ReleasedDocument | undefined;
for (const version of versions) {
  baseline = selectContractBaseline(await releasedDocument(version));
  if (baseline) break;
}
if (!baseline) {
  console.log(
    `[check:contract] no release of ${manifest.name} has a document with ${API_VERSION_PREFIX} paths yet (looked at ${versions.length} final releases, newest ${versions[0] ?? "none"}); nothing to compare, passing`
  );
  process.exit(0);
}

const findings = findBreakingChanges(baseline.document, current);
if (findings.length > 0) {
  console.error(`[check:contract] breaking changes against ${baseline.tag}:`);
  for (const finding of findings) console.error(`  ${finding}`);
  console.error(
    `[check:contract] a caller of ${baseline.tag} must keep working under ${API_VERSION_PREFIX}; a breaking change belongs under a new version prefix`
  );
  process.exit(1);
}
console.log(`[check:contract] no breaking change against ${baseline.tag}`);
