# Catalyst CLI

`catalyst` is the command line tool for a Workshape Catalyst instance. It synchronizes agents and skills between a folder and an instance, and has one command for every asset operation, for every kind the instance registers (`catalyst <kind> <verb>`, `catalyst context`, `catalyst kinds`).

```sh
npm install --global @work-shape/catalyst-cli
catalyst --help
```

`catalyst setup <claude-code|codex|other> --instance <url>` connects an AI tool on your computer: it logs in by a code you confirm in the browser and writes the Catalyst skill the package ships to `~/.claude/skills/catalyst/` or `~/.agents/skills/catalyst/`.

It needs Node 22 or later. The key is read from `CATALYST_API_KEY`, is sent only to the instance you name over HTTPS, and is never written into the working copy.

Run `catalyst doctor` to check the address, sign-in, versions and effective key rights. Its four lines contain no keys, tokens, identities or response contents and are safe to share. Pass `--instance <url>` to select an instance explicitly. Use the instance's HTTPS origin, without `/api` or a sign-in path.

A CLI works with a newer server that speaks the same contract revision (the `catalyst-contract-revision` header): the command runs, one line on stderr says so, and a CLI installed with `npm install --global` updates itself in the background; any other install, CI and `CATALYST_NO_AUTO_UPDATE=1` get the line with the update command. Otherwise the CLI must be the server's release. When the server's first answer to a command names a newer release of another revision, a CLI installed with `npm install --global` installs that version of itself, says so in one line on stderr and runs the command again, also when a coding agent or a script runs it without a terminal; a Catalyst skill that `catalyst setup` wrote and you did not change is updated with it. It never installs an older version, never reacts to a later answer of the same command, never replaces a checkout `npm link` points at, and never runs in CI (`CI` set) or with `CATALYST_NO_AUTO_UPDATE=1`. There, and when the install fails, commands print the exact update command, including prerelease versions, for example:

```powershell
npm install --global @work-shape/catalyst-cli@<server-version>
catalyst doctor
```

Replace `<server-version>` with the version in the diagnostic. Run each line separately; this also works in Windows PowerShell 5.1, which does not support `&&`. A project-local installation is never updated by the CLI: the diagnostic names the project's folder and its install command (npm, pnpm or yarn, exact version), or `pnpm add --global` for pnpm's global install; run it there, then `npx catalyst doctor`. A run of `npx` or `pnpm dlx` names the same command with the server's version. Updating the CLI preserves saved sign-ins. After a manual update, run `catalyst setup <tool> --instance <url>` again to refresh the installed skill.

MIT licence.
