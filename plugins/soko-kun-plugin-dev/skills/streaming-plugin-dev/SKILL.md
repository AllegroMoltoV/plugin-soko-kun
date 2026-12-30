---
name: streaming-plugin-dev
description: The process of developing and publishing an OBS Studio plugin, from planning to a listing on Plugin Soko-kun (配信プラグイン倉庫くん, https://soko-kun.a11v.dev). Use when the user wants to create, scaffold, test, release, or publish an OBS Studio plugin (filter, source, dock, transition, or output), set up obs-plugintemplate, add headless render tests to CI, release with build provenance attestations and immutable releases, or submit a plugin to Plugin Soko-kun or fix a submission it refused.
tags: [obs-studio, obs-plugin, streaming, plugin-development, claude-code, github-actions, release]
---

# Developing and publishing an OBS Studio plugin

Plugin Soko-kun (配信プラグイン倉庫くん) is a free catalog of open-source OBS Studio plugins that checks releases picked up from GitHub Latest against its review criteria: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md (in Japanese). `submit_plugin` in `check` mode ([references/soko-kun.md](references/soko-kun.md)) reports findings without registration. This skill states when the criteria must hold.

## Tell the author this first

Before planning, tell the author the following and confirm that it matches their intent:

> When your plugin is listed on this platform, anyone can download its files from GitHub for free, and anyone can use and redistribute its code commercially under the conditions of its license. Income from sales is limited to selling or support outside this platform on that basis. If you want to earn only by selling the files, or to restrict commercial use, your plugin is not eligible for listing. If bundled assets restrict commercial use, declare restrictedAssets in .soko-kun/config.json. If your plugin has paid features or needs paid services the user subscribes to separately, declare paidFeatures and paidServices in .soko-kun/config.json. Missing declarations are shown as unknown. A free download does not establish free use or unrestricted rights to bundled assets.

## Rules for every stage

- Get the author's approval before every write outside the working tree. Read-only operations need none: `gh api` GET requests, `gh run list`, `gh release view`, `get_plugin`, `search_plugins`, `list_my_plugins`, and `submit_plugin` in `check` mode.
- OBS Studio and its plugin folder are shared with the author. Keep builds out of that folder, confirm with the author before starting OBS, and leave keyboard focus to the author while they work (see [references/local-verification.md](references/local-verification.md)).
- No commit in the public history contains private information, such as API keys, stream keys, exported OBS profiles, local paths, or other people's identifiers.
- Move to the next stage only after the author agrees that the current one is done.

## Stages

| Stage | Reference |
| --- | --- |
| 1. Plan | [planning.md](references/planning.md) |
| 2. Scaffold from obs-plugintemplate | [scaffold.md](references/scaffold.md) |
| 3. Implement | [obs-api-pitfalls.md](references/obs-api-pitfalls.md) |
| 4. Verify in OBS Studio on Windows | [local-verification.md](references/local-verification.md) |
| 5. Test in CI | [ci-tests.md](references/ci-tests.md) |
| 6. Release | [release.md](references/release.md) |
| 7. List on Plugin Soko-kun | [soko-kun.md](references/soko-kun.md) |

### 1. Plan

- The requirements are written from [templates/INIT.md](templates/INIT.md) and agreed with the author.
- The name has no "OBS", and a new repository name has no `obs-` prefix (`plugin-name`).
- The license is open source and compatible with the dependencies (`open-source-license`, `license-compatibility`).
- Paid features, paid services, bundled assets, and support pages are decided (`pricing-declaration`).
- Read the current listing guide linked from [references/soko-kun.md](references/soko-kun.md). Agree with the author on the plugin's official display name, logo, and a demonstration image, such as an animated GIF showing the plugin in action.
- External links such as `supportUrl`, and the images in `.soko-kun/`, are in the first listed release. Adding or changing them later holds the next release for an administrator (`diff-external-link`, `diff-binary-added`).

### 2. Scaffold

- Fix known obs-plugintemplate issues so tags like `v1.0.0` create releases. Check CI on all three operating systems.
- Offer the optional Dependabot setup in the listing guide. Apply only with author approval.

### 3. Implement

- The code builds without warnings on all three operating systems, because the template's CI treats warnings as errors.
- If the plugin sends anything over the network, the beginning of the README states what is sent and where (`user-data-handling`).
- No document or release note tells users to turn off a security feature or to run a downloaded script, even as a warning (`no-security-bypass`, `no-terminal-paste`).
- The README states the origin and license of each bundled asset, and `.soko-kun/config.json` matches the README (`pricing-declaration`, `license-notices`).

### 4. Verify in OBS Studio

- The plugin has been checked in a separate, portable OBS Studio, and the author has tried it.

### 5. Test in CI

- A CI test loads the plugin into libobs, checks its output on each declared operating system, and fails without the feature under test. [templates/](templates/) has a starting point.
- Before the first listed release, workflows use least-privilege permissions and actions pinned to commit SHAs. Later workflow changes hold the next release for an administrator (`ci-hardening`, `diff-workflow-changed`).

### 6. Release

- The listing uses the agreed display name and images. Reuse suitable assets from the README or elsewhere. If an agreed asset is unavailable, discuss alternatives with the author.
- Before tagging, the listing configuration and image files in the release commit meet the current listing guide.
- Before each release, use `submit_plugin` in `check` mode. Report GitHub Latest conditions separately from the default-branch HEAD review. Neither verifies the draft ZIP. Never infer an unknown tag or commit. Report evidence, failures and unchecked items. An unclear finding alone does not require a fix. The network scan runs after publication. Document actual external transfers and destinations.
- Attach all files before publishing. Windows builds use ZIP. Open the archive and try the packaged plugin in portable OBS.
- If completing the check requires waiting or retrying later, immediately ask the author to choose between:
  - Waiting for the check to complete or become available.
  - Proceeding with the release without the completed check.
- Explain any known waiting time and the risk of publishing without a completed check. Do not wait, schedule a retry, or proceed without the author's choice.
- The repository is public, the release is immutable, and every release file has a build provenance attestation from the workflow run for the release tag, verified before the draft is published (`attestation`, `immutable-release`).
- The release has no `.exe` or `.msi` file (`distribution-format`), and its tag is on a commit of the default branch (`tag-not-on-default-branch`).
- The default branch accepts changes only through pull requests and cannot be force-pushed or deleted (`repository-protection`).

### 7. List on Plugin Soko-kun

- For existing projects, [connect via MCP](https://soko-kun.a11v.dev/about?lang=en#mcp) and sign in as a GitHub repository admin. Connecting and checking do not register the plugin. Register only on request. Do not resubmit for updates.
- At least 15 minutes after publication, match the requested tag in `list_my_plugins`. Follow its notes for missing results and `waitsFor` for blockers. Recheck checking versions at `checkAgainAfter`. An older listing does not confirm the new release.

- The plugin is registered and listed, `list_my_plugins` shows no blocker that waits for the author, and the author has seen the review findings and the `notices`.
- Images sync periodically after a release is listed. Missing images immediately after listing are expected and do not by themselves indicate a bug. Allow time for synchronization, then verify that the public listing shows the agreed display name and images. Report any remaining discrepancy to the author.
