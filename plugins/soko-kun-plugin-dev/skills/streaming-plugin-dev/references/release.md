# Releases with attestations

Criteria document: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md (listing conditions: `attestation`, `immutable-release`, `distribution-format`)

Plugin Soko-kun lists a release only if it is immutable, every release file has a build provenance attestation made by the repository's release workflow for that tag, and no file is an `.exe` or `.msi` installer. This file describes the workflow changes that met these conditions in published plugins, and the release procedure.

## Release from a public repository

Make the repository public before the release that you want listed. Plugin Soko-kun accepts only public repositories. In addition, GitHub's documentation states that on the GitHub Free, Pro, and Team plans, artifact attestations are available only for public repositories; private and internal repositories need GitHub Enterprise Cloud: https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations

Before the repository becomes public, remove private information from the whole history (see "Do not put private information into the repository" in [SKILL.md](../SKILL.md)). Making a repository public is an external operation: get the author's approval first.

## Changes to the template's workflows

These changes were made in one pull request to a published plugin (+30 and -2 lines) and produced immutable releases with an attestation for every file. Apply them to `.github/workflows/push.yaml` and `.github/workflows/build-project.yaml` of a repository created from obs-plugintemplate.

### `push.yaml`, `create-release` job

1. Give the job its own permissions:

   ```yaml
   permissions:
     contents: write
     id-token: write
     attestations: write
   ```

2. In the tag check step, add `?(v)` to the front of both `case` patterns, so that `v1.0.0` and `v1.0.0-rc1` are accepted (see [scaffold.md](scaffold.md)).

3. After the `Generate Checksums` step and before the `Create Release` step, add two steps. The first writes the SHA-256 of every release file to a file outside the workspace:

   ```yaml
   - name: List Release Files
     if: fromJSON(steps.check.outputs.validTag)
     run: |
       shopt -s extglob
       shopt -s nullglob
       cd ${{ github.workspace }}
       files=(@(*.exe|*.zip|*.pkg|*.deb|*.ddeb|*.tar.xz))
       sha256sum "${files[@]}" > ${{ runner.temp }}/release-checksums.txt
   ```

   The pattern matches the files that the template's `Create Release` step uploads (`*.exe`, `*.zip`, `*.pkg`, `*.deb`, `*.ddeb`, `*.tar.xz`).

   The second creates the attestation for all of them, with the action pinned to a full commit SHA:

   ```yaml
   - name: Attest Build Provenance
     if: fromJSON(steps.check.outputs.validTag)
     uses: actions/attest-build-provenance@4d101475d8b20a2381f78447822ac1eab6504dd8 # v4.2.2
     with:
       subject-checksums: ${{ runner.temp }}/release-checksums.txt
   ```

   Keep the file list in step 3 the same as the list of files that the release step uploads. A release file without an attestation fails the `attestation` condition.

### `build-project.yaml`

On the macOS and Ubuntu jobs, the template restores a ccache cache with `actions/cache/restore`. Add `if: github.ref_type != 'tag'` to that step in both jobs, so that tag builds start from a clean state and nothing from an earlier build's cache goes into a release.

### Further hardening

The changes above are what the listed plugins used. The review criterion `ci-hardening` asks for more: minimal `permissions` (the template sets `contents: write` at the top level of `push.yaml`), every action pinned to a full commit SHA (the template uses tags such as `actions/download-artifact@v4`), `persist-credentials: false` on checkout, and Dependabot for actions. The plugins this skill is based on did not apply all of these. Read the criterion and decide with the author. Make these changes while scaffolding, before the first release that will be listed: after listing, each later change to a workflow holds the next release, as the next paragraph explains.

Any change under `.github/workflows/`, `.github/actions/`, or `.github/scripts/` between the listed release and a new release makes Plugin Soko-kun hold the new release for an administrator (`diff-workflow-changed`). This includes the changes above when the plugin is already listed, and Dependabot updates of actions. A held release is not rejected; it waits. To explain the change, with the author's approval, open an issue at https://github.com/AllegroMoltoV/plugin-soko-kun/issues . Adding a link or a download from a host other than the repository, `obsproject.com`, and Plugin Soko-kun has the same effect (`diff-external-link`). The rule checks every added line in every file, so it also holds a release that adds `supportUrl` to `.soko-kun/config.json`, or a link in the README to a store, a support page, or an asset license page. Write these links in the first release that will be listed. While a new release is held, the previously listed release stays listed.

## Release files

- After these changes, a release also contains the macOS `.pkg`, the Ubuntu `.deb` and `.ddeb`, and the source `.tar.xz`, in addition to the Windows `.zip`.
- The template's packaging configuration also collects `.exe` files (`'windows-x64;zip|exe'`). The default Windows packaging produced only a zip in the listed plugins. Do not attach an installer: `.exe` and `.msi` files fail `distribution-format`.
- The macOS `.pkg` from the template is not signed or notarized, and Gatekeeper rejected it. If you list only Windows, declare it in `.soko-kun/config.json` with `"os": ["windows"]` (see [soko-kun.md](soko-kun.md)). Do not tell users in the README to work around Gatekeeper ("Open Anyway", `xattr`): such instructions are a serious review finding and hold the release.

## Turn on immutable releases

With the author's approval, turn on immutable releases in the repository settings. Read the setting back with `gh api repos/<owner>/<repo>/immutable-releases`. Only releases published after the setting is on are immutable; earlier releases stay mutable. After turning it on, publish a new version.

Check it after publishing:

```sh
gh api repos/<owner>/<repo>/releases/latest --jq .immutable
gh release view <tag> --repo <owner>/<repo> --json isImmutable,assets
```

In a listed plugin, `isImmutable` was `true` and every asset had a `digest` starting with `sha256:`.

## Release procedure

1. With the author's approval, merge the release changes to `main` and confirm that CI passes on `main`. If the default branch ruleset requires an approval that the author cannot give, see [When the default branch ruleset requires an approval](#when-the-default-branch-ruleset-requires-an-approval).
2. With the author's approval, create an annotated tag such as `v1.0.0` on that commit and push it.
3. Wait until every job of the tag's workflow run passes.
4. The workflow creates a draft release. Download the Windows zip from the draft and check its contents: the DLL's version and the `data` folder match `main`.
5. Install that zip into a portable OBS and check that the plugin works (see [local-verification.md](local-verification.md)). With the layout fix in [scaffold.md](scaffold.md), the zip has `<name>\<name>.dll` and `<name>\data\`. Copy the `<name>` folder into `plugins\` of the portable folder. If the zip still has `<name>\bin\64bit\<name>.dll`, the layout fix is missing: a portable OBS 33 does not read that layout, and an installed OBS 33 marks it as Legacy.
6. With the author's approval, publish the release.
7. Download every release file into an empty folder, compare each SHA-256 with the asset's `digest`, and run `gh attestation verify <file> --repo <owner>/<repo>` on each file.
8. Check that `https://github.com/<owner>/<repo>/releases/latest` points to the new release.

Never move or reuse a published tag. To fix a release, publish a new version. With immutable releases, a published release and its tag cannot be changed.

Users can verify downloads with `gh attestation verify` too. Showing them how is a recommendation (`user-verification-guide`).

## Protect the default branch

Anyone with write access to the repository can push to it, push a tag, and create a release. The release workflow from obs-plugintemplate runs for a tag on any commit (`on.push.tags: ['*']`). Plugin Soko-kun holds a new version for an administrator when its tag points to a commit that is not on the default branch (`tag-not-on-default-branch`). A published immutable release and its tag cannot be changed.

- Tag every release on a commit of the default branch.
- With the author's approval, add a ruleset for the default branch that requires a pull request before merging and blocks force pushes and deletion (`repository-protection`). Changes the author did not intend, such as a mistaken direct push to `main`, then cannot reach the default branch, and every change stays as a pull request. In the API, the rules are `pull_request`, `non_fast_forward`, and `deletion`, and the target is `~DEFAULT_BRANCH`.
- For an author who develops alone, set `required_approving_review_count` to 0 and add no bypass actors to this ruleset. The author can then merge their own pull request with `gh pr merge <n>` and a merge method that the repository allows, such as `--squash`, without bypassing the ruleset. If the author works with collaborators, also require approvals.
- `repository-protection` reads the ruleset rules that GitHub applies to the default branch, so it does not matter which rulesets hold the rules or whether a ruleset targets the branch by its name. Classic branch protection rules are not counted, so use a ruleset. After changing a ruleset, confirm the rules with `gh api repos/<owner>/<repo>/rules/branches/<default branch>`. The response lists `pull_request`, `non_fast_forward`, and `deletion` when the default branch is protected.

The ruleset does not stop anyone who can open and merge pull requests with the author's account. That includes this skill: get the author's agreement before each merge, as the approval rules in SKILL.md require. Plugin Soko-kun relies on immutable releases, attestations, and the takeover signals against a takeover of the author's account.

## When the default branch ruleset requires an approval

If the default branch ruleset requires one approving review, an author who develops alone cannot approve or merge their own pull request. Earlier guidance added the Repository admin role to the bypass list with `"bypass_mode": "pull_request"` ("For pull requests only" on the rules page) and merged with `gh pr merge <n> --admin`. That setting still counts toward `repository-protection`, but the approval stops nothing for an author who develops alone, and a merge with the bypass also skips the required checks.

This change is for an author who develops alone. To move to the recommended setting, change only the approval count and the Repository admin exception, and keep every other rule and exception. The author can make the same change on `https://github.com/<owner>/<repo>/settings/rules`. With the API, follow the steps below.

- Run the commands in a POSIX shell such as Git Bash. Windows PowerShell 5.1 breaks the quotes of the `--jq` expressions and saves `>` output as UTF-16.
- Create a folder outside the working tree with `mktemp -d`, tell the author its absolute path, and write every file below into it. Write the path itself in each command, because shell variables do not carry over between Claude Code's commands. Below, `<dir>` stands for that path.
- If a command exits with an error, stop and tell the author.

1. Save the active rules of the default branch, and list the rules that require an approval:

   ```sh
   gh api --paginate repos/<owner>/<repo>/rules/branches/<default branch> > <dir>/rules-before.json
   gh api --paginate repos/<owner>/<repo>/rules/branches/<default branch> --jq '.[] | select(.type == "pull_request") | "\(.ruleset_id) \(.ruleset_source_type) \(.parameters.required_approving_review_count)"'
   ```

   Each line shows the ruleset ID, where the ruleset is defined, and the approval count. Check every line before changing anything. If a second field is not `Repository`, stop and tell the author: an organization or enterprise owner changes that ruleset. If an approval count is 2 or more, stop: the repository expects reviews from collaborators, and the author keeps the approvals. Otherwise, confirm with the author that nobody else reviews pull requests in the repository, and do steps 2 to 6 for each ruleset whose approval count is 1.
2. Save the ruleset in a form that can be sent back:

   ```sh
   gh api repos/<owner>/<repo>/rulesets/<id> --jq '{name, target, enforcement, conditions, rules, bypass_actors}' > <dir>/ruleset-<id>-restore.json
   ```

3. Build the request body from the same ruleset. It keeps `name`, `target`, `enforcement`, `conditions`, and every rule and exception, sets the approval count to 0, and drops every entry for the Repository admin role (`RepositoryRole` 5), including one with `"bypass_mode": "always"`:

   ```sh
   gh api repos/<owner>/<repo>/rulesets/<id> --jq '{name, target, enforcement, conditions, rules: [.rules[] | if .type == "pull_request" then .parameters.required_approving_review_count = 0 else . end], bypass_actors: [.bypass_actors[] | select((.actor_type == "RepositoryRole" and .actor_id == 5) | not)]}' > <dir>/ruleset-<id>-body.json
   ```

   Do not write the body by hand. `rules` and `bypass_actors` replace the whole lists, so a body with only some rules, or an empty `bypass_actors`, removes the rules and exceptions that the author added, such as required status checks or an exception for an automation app.
4. Show the author both files and explain the change: the approval count becomes 0, the listed Repository admin entries go away, and everything else stays. Point out which branches `conditions.ref_name` covers, because the change applies to all of them. Without the exception, every remaining rule applies to the author's own pull requests, so explain each rule type other than `deletion`, `non_fast_forward`, and `pull_request`:
   - `required_status_checks`: each context must pass. A check from a workflow that skips some paths, such as the template's `paths-ignore: '**.md'`, stays pending and blocks the merge. Compare the contexts with the checks that ran on a recent pull request (`gh pr checks <n>`).
   - Other types, such as `required_signatures`, `required_linear_history`, `required_deployments`, `code_scanning`, and `merge_queue`, also have to be satisfied before a merge.
   - In `pull_request`, `"require_code_owner_review": true`, a non-empty `required_reviewers`, or `"require_last_push_approval": true` can still require a review from someone other than the author.

   Let the author decide whether to change those rules or to keep the current setting, and get the author's approval for the change.
5. After the approval, send the body with `gh api -X PUT repos/<owner>/<repo>/rulesets/<id> --input <dir>/ruleset-<id>-body.json`.
6. Confirm the result in two places, because `rules/branches` does not show exceptions:
   - `gh api --paginate repos/<owner>/<repo>/rules/branches/<default branch>` lists the same rules as `<dir>/rules-before.json`, except that the approval count is 0. `repository-protection` needs `pull_request`, `non_fast_forward`, and `deletion` among them.
   - `gh api repos/<owner>/<repo>/rulesets/<id>` shows the same `name`, `target`, `conditions`, and `enforcement` as `<dir>/ruleset-<id>-restore.json`, and its `bypass_actors` without the Repository admin role.

To undo the change for a ruleset, send its saved copy back with `gh api -X PUT repos/<owner>/<repo>/rulesets/<id> --input <dir>/ruleset-<id>-restore.json`, after the author's approval. Keep the folder until the author no longer needs it.

Merge later pull requests with `gh pr merge <n>` without `--admin`, each after the author's approval.

On the GitHub Free plan, rulesets cannot be used for private repositories (the API returns 403).
