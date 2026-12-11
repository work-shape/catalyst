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
  .object({ name: z.string(), version: z.string() })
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

const current: unknown = JSON.parse(generateArtifact());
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
