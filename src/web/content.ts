// 固定ページの本文。利用規約とプライバシーポリシーは日本語版が正で、ほかのページは英語版が正。
// 段落は平文で持ち、表示のときにエスケープする。{{ORIGIN}} は表示のときにサイトの URL へ置き換える。
import type { Lang } from './i18n';

export const PAGE_KEYS = ['about', 'policy', 'submit', 'security', 'report', 'terms', 'privacy'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

// 本文の要素。文字列は段落、code はコードブロック、list は箇条書き。
// contact は「連絡先を表示」ボタン。アドレスは本文に書かない。
export type Block = string | { code: string } | { list: string[] } | { contact: true };

export interface PageContent {
  title: string;
  // id は見出しのアンカー。MCP の説明やスキルから節へ直接リンクするときに付ける。
  sections: Array<{ id?: string; heading: string; paragraphs: Block[] }>;
}

// 正とする版。利用規約とプライバシーポリシーは日本語版、ほかは英語版。
export const AUTHORITATIVE: Record<PageKey, Lang> = {
  about: 'en',
  policy: 'en',
  submit: 'en',
  security: 'en',
  report: 'en',
  terms: 'ja',
  privacy: 'ja',
};

const dependabotExample = `version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
    open-pull-requests-limit: 1
    groups:
      actions: { patterns: ["*"] }`;

export const PAGES: Record<Lang, Record<PageKey, PageContent>> = {
  en: {
    about: {
      title: 'What is Plugin Soko-kun?',
      sections: [
        {
          heading: 'What this service is',
          paragraphs: [
            'Plugin Soko-kun is an independent, open registry of third-party plugins for OBS Studio. It is an unofficial service that is not affiliated with the OBS Project or OBS Forums.',
            'The registry does not host files. It records information from public GitHub repositories and links to the files that authors publish in GitHub Releases.',
            'Download files directly from GitHub, because this platform does not host them.',
            'Plugin files are free to download from public GitHub releases. Plugins that are distributed only as paid files without public source are not listed.',
            'The license on a plugin page, and whether it is approved by the OSI or certified as free by the FSF, is what this platform checked at the tag of the listed version. Paid features, paid external services, restrictions on bundled assets, and the support page are declared by the author. This platform does not verify the declarations.',
          ],
        },
        {
          heading: 'Use from AI agents (MCP)',
          paragraphs: [
            'Connect an MCP client to the endpoint /mcp on this site. In Claude Code, run:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'In Codex, run:',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            'Searching and viewing details work without signing in to GitHub. To submit a repository, sign in with GitHub from the MCP client (in Claude Code, run /mcp; in Codex, run codex mcp login plugin-soko-kun). This platform itself never gets write access to your GitHub repositories.',
            'Example requests: "Find a pitch shift plugin that works on Windows", "Register the OBS plugin in this GitHub repository", "Check whether my plugin\'s new release is listed".',
            'search_plugins takes excludePaid and excludeRestrictedAssets. With excludePaid set to true, it leaves out plugins that declare paid features or paid external services. With excludeRestrictedAssets set to true, it leaves out plugins that declare restrictions on bundled assets. Neither leaves out plugins without declarations, so the results can still include plugins with paid features or restricted assets.',
          ],
        },
        {
          heading: 'Supporting development',
          paragraphs: [
            'Plugin Soko-kun is free to use. If you would like to help with its running costs and development, you can sponsor the developer on GitHub Sponsors: https://github.com/sponsors/AllegroMoltoV',
            'Sponsoring is optional. It has no effect on how plugins are listed or checked.',
          ],
        },
      ],
    },
    policy: {
      title: 'Listing policy',
      sections: [
        {
          heading: 'Listing policy',
          paragraphs: [
            'This platform lists plugins that the author, who administers the GitHub repository, submits and that meet all of the following conditions.',
            {
              list: [
                'The repository is public on GitHub and is not archived.',
                'The license of the code, at the tag of the version, is approved by the OSI or certified as free by the FSF. This platform uses the license that GitHub detects at the commit of the tag. OBS Studio plugins link with libobs, so choose GPL-2.0-or-later or a license compatible with it.',
                'The CMakeLists.txt at the root of the repository references libobs, for example with find_package(libobs), and the repository contains C or C++ sources.',
                'The latest release on GitHub has the plugin files attached. GitHub records a SHA-256 digest for files uploaded to a release, and this platform uses that digest for checks.',
                'The latest release is an immutable release. Turn on immutable releases in the repository settings before you publish it.',
                'Every file in the release has a build provenance attestation. Create it in the release workflow with actions/attest-build-provenance.',
                'The release has no exe or msi installers. Ship Windows builds as zip files.',
                'The release passes the automated checks. The Security page describes the checks.',
              ],
            },
            'This platform lists only files that are free to download from public GitHub releases. Plugins that publish the same files for free on GitHub and also sell them or accept donations elsewhere can be listed, and so can plugins that unlock some features when users pay the author.',
            'Plugins that are distributed only as paid files without public source are not listed, because this platform cannot check their contents before purchase.',
            'Whether AI was used to develop a plugin does not affect listing. The same conditions apply to every plugin. Disclosing the use of AI is not required.',
            'This platform does not certify safety or quality by listing a plugin, so check plugins yourself before using them.',
          ],
        },
      ],
    },
    submit: {
      title: 'Submit a plugin',
      sections: [
        {
          heading: 'Already have a plugin?',
          paragraphs: [
            'Connect your AI client and sign in with GitHub as a repository admin. This does not register anything. To register, give the agent the repository URL and ask it to register the plugin. The development skill is optional. Connection steps {{ORIGIN}}/about?lang=en#mcp',
          ],
        },
        {
          heading: 'Build your plugin with Claude Code',
          paragraphs: [
            'The OBS Forums resource policy (updated July 29, 2026) does not accept resources written entirely or largely with AI coding tools: https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ This platform lists plugins under the same conditions whether or not AI was used, so a plugin you build with Claude Code can be listed here.',
            'Video: building, testing, and publishing an OBS Studio plugin with Claude Code and this platform: https://youtu.be/fHonQmddp7A Article: https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            'If you build your plugin with Claude Code, you can install a skill that describes the process of developing and publishing an OBS Studio plugin.',
            'Install it by running the following in a terminal:',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            'The skill follows the listing conditions and the review criteria of this platform: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: 'Plugins you can submit',
          paragraphs: [
            'This platform lists OBS Studio plugins whose author administers the GitHub repository and submits it. Check that your repository meets all of the following conditions before submitting.',
            {
              list: [
                'The repository is public on GitHub and is not archived.',
                'The license of the code, at the tag of the version, is approved by the OSI or certified as free by the FSF. This platform uses the license that GitHub detects at the commit of the tag. OBS Studio plugins link with libobs, so choose GPL-2.0-or-later or a license compatible with it.',
                'The CMakeLists.txt at the root of the repository references libobs, for example with find_package(libobs), and the repository contains C or C++ sources.',
                'The latest release on GitHub has the plugin files attached. GitHub records a SHA-256 digest for files uploaded to a release, and this platform uses that digest for checks.',
                'The latest release is an immutable release. Turn on immutable releases in the repository settings before you publish it.',
                'Every file in the release has a build provenance attestation. Create it in the release workflow with actions/attest-build-provenance.',
                'The release has no exe or msi installers. Ship Windows builds as zip files.',
              ],
            },
            'Paid sales and support are handled as follows.',
            {
              list: [
                'Selling or accepting donations elsewhere: If you publish the same files for free on GitHub, you can also sell them in an external store or accept donations. Put your support or store page in supportUrl in .soko-kun/config.json.',
                'Unlocking some features with payment: A plugin with features that users unlock by paying the author can be listed if you declare paidFeatures in .soko-kun/config.json.',
                'Paid files without public source: Plugins that are distributed only as paid files without public source are not listed, because their contents cannot be checked before purchase.',
              ],
            },
            'Write external links from the first release. If a later release adds supportUrl, or links in the README to a store, a support page, or an asset license page, that release waits for an administrator to confirm it. Until then, the previously listed release stays listed.',
          ],
        },
        {
          heading: 'Before publishing',
          paragraphs: [
            'Give the agent the repository URL and ask “Check only. Do not register.” Use submit_plugin in check mode up to 5 times per 24 hours. Release conditions use GitHub Latest. Without Latest, some checks remain open. The review reads default-branch HEAD, not the draft ZIP.',
            'Required: enable immutable releases. Attach all files with build provenance to the draft. You cannot add files later. Use ZIP for Windows, not separate EXE or MSI installers. {{ORIGIN}}/policy?lang=en',
            'Recommended: unpack the ZIP, check the files and load the plugin in a separate OBS installation. The catalog checks the published files and scans for network APIs after release. An unscanned result alone requires no README change. Disclose actual transfers and destinations.',
            'The rules that look for instructions to turn off a security feature or to run a downloaded command also match sentences that tell users not to do it.',
          ],
        },
        {
          heading: 'How to submit',
          paragraphs: [
            'Connect your MCP client to {{ORIGIN}}/mcp. In Claude Code, run:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'Sign in with your GitHub account from the MCP client. In Claude Code, run /mcp and choose plugin-soko-kun. In Codex, connect with codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp, then sign in with codex mcp login plugin-soko-kun. This platform itself never gets write access to your GitHub repositories.',
            'Ask the AI agent to submit your repository, for example: "Register the OBS plugin in https://github.com/<owner>/<repository>". You can also tell the agent the category, such as audio filter or dock.',
          ],
        },
        {
          heading: 'After submitting',
          paragraphs: [
            'This platform registers the plugin as waiting for checks. Until a release passes the checks, the plugin does not appear in search or on its own page.',
            'Checks run every 15 minutes and usually finish within a few hours.',
            'Ask the agent to check the exact tag with list_my_plugins at least 15 minutes after publication. If the plugin is missing, check the URL, sign-in and admin rights. If only the tag is missing, check publication and GitHub Latest. Sync follows Latest. A draft or prerelease is not Latest. Do not register again.',
            'Follow checkAgainAfter when provided. Otherwise recheck later. These times are estimates. If Latest is still missing, include the URL, tag, publication and last check times and current listing if known when contacting the developer {{ORIGIN}}/contact?lang=en',
            'Some releases wait for an administrator to confirm them. To explain the changes in such a release, open an issue in the repository of this platform: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: 'When a submission is refused',
          paragraphs: [
            'The AI agent shows the reason code and how to fix it. Fix the cause and submit again.',
            {
              list: [
                'not_admin: You do not have admin permission on the repository. Ask an administrator of the repository to submit it.',
                'private_repository, archived_repository: Make the repository public, or unarchive it.',
                'no_license: GitHub finds no license file at the commit of the latest release tag. Put a LICENSE file with a license approved by the OSI or certified as free by the FSF at the root of the repository, then publish a new release. OBS Studio plugins link with libobs, so use GPL-2.0-or-later or a license compatible with it.',
                'license_unrecognized: GitHub cannot identify the license file. Keep only the standard license text in LICENSE. Move copyright notes, third-party notices, and asset licenses to NOTICE or the README, then publish a new release.',
                'license_not_open: The license is not approved by the OSI and not certified as free by the FSF. This platform lists only plugins under such licenses. Change the license, then publish a new release.',
                'not_obs_plugin: Make the root CMakeLists.txt reference libobs.',
                'no_release, no_verifiable_asset: Check GitHub Latest and its attached plugin files.',
                'duplicate: The repository is already registered. Open its page from the search.',
                'name_reserved: A listed plugin used this repository name before it was renamed. Rename the repository to a name that no listed plugin has used, then submit again.',
                'rate_limited: You can submit up to 10 times in 24 hours. Try again later.',
                'invalid_url: Give the repository URL in the form https://github.com/<owner>/<repository>.',
                'not_found: The repository was not found. Check the URL and that the repository is public.',
                'unsupported_tag: Use a release tag with only letters, digits, ".", "-", and "_", up to 100 characters.',
                'github_unavailable: GitHub did not respond normally. Try again later.',
                'not_immutable: Turn on immutable releases in the repository settings, then publish a new release.',
                'installer_not_allowed: Remove the exe and msi files. Ship Windows builds as zip files, then publish a new release.',
                'no_attestation: Add actions/attest-build-provenance to the release workflow so that every file has an attestation, then publish a new release.',
              ],
            },
          ],
        },
        {
          heading: 'Logo and description image',
          paragraphs: [
            'Authors can show one logo and one description image. Place the images in the .soko-kun folder of the repository.',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                'Logo: name the file logo. Keep it within 256 KB and 1,024 px on each side.',
                'Description image: name the file image. Keep it within 1.5 MB and 4,096 px on each side. GIF images play as animations.',
              ],
            },
            'This platform does not accept SVG, which can contain scripts, so use the extension png, jpg, jpeg, gif, or webp.',
            'Publish a new release after changing an image. The platform syncs the images once that release is listed.',
            'This platform does not show images that do not meet these conditions, so check the conditions if an image does not appear.',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            'In .soko-kun/config.json, authors can declare the display name and the supported OS, and also declare paid features, paid external services, restrictions on bundled assets, and a support page. Place the file in the same .soko-kun folder as the images.',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name: The display name, from 1 to 60 characters. Without it, this platform shows the repository name.',
                'os: An array of windows, macos, and linux. With it, this platform lists the files for the declared OS and the files whose OS cannot be guessed from the name, and hides the files guessed to be for another OS. Without it, this platform guesses the OS from the file names.',
                'paidFeatures: true if some features are unlocked by paying the author, otherwise false.',
                'paidServices: An array of the names of paid services that users must subscribe to separately, including services for which users bring their own paid API key. Up to 5 names of up to 60 characters each. Write [] if there are none.',
                'restrictedAssets: true if bundled assets such as models, sounds, fonts, or images prohibit commercial use or have other restrictions, otherwise false. State the origin and license of each bundled asset in the README or a NOTICE file.',
                'supportUrl: The https URL of your support or store page. Only booth.pm, gumroad.com, itch.io, patreon.com, ko-fi.com and their subdomains, and https://github.com/sponsors/<account> are accepted.',
              ],
            },
            'All fields are optional. Without the four declarations, the plugin page and the MCP responses show that the author has not declared them.',
            'Declarations are made by the author, and this platform does not verify them. "Do not list false information" in the obligations of authors in the terms of use also applies to them. The review reports a recommendation when the README and the declarations disagree.',
            'This platform reads the file at the tag of each new release, so publish a new release after you change the file.',
            'This platform does not list a release whose file is not valid JSON, whose name or os is invalid, or that has no files for the declared OS. An invalid value of the four declarations is ignored and treated as not declared, and does not stop the listing. list_my_plugins and the check mode of submit_plugin report it in notices.',
            'Write supportUrl in the first release. Adding it in a later release makes that release wait for an administrator to confirm it.',
            'When the listed release declares none of the four, list_my_plugins returns declarations_missing in notices. It does not stop the listing.',
          ],
        },
        {
          heading: 'Updating and withdrawing',
          paragraphs: [
            'To update a listing, publish a new release on GitHub. This platform picks it up automatically and lists it after it passes the checks. This platform also updates the summary from the repository description.',
            'If a new release is not listed, ask your AI agent to check it with list_my_plugins. The agent shows the reason and how to fix it.',
            'To withdraw a listing, make the repository private or delete it, or send a request as described on the Report page.',
          ],
        },
        {
          heading: 'Protecting your releases',
          paragraphs: [
            'Tag each release on a commit of the default branch. A release whose tag points to a commit that is not on the default branch waits for an administrator to confirm it.',
            'These settings are optional for listing.',
            'Use a default branch ruleset to require pull requests (PRs) and block force pushes and deletion. Solo developers can merge their own PRs with zero required approvals and no bypass. Require approvals when working with others. The review combines all applicable rulesets, including organization and branch name rulesets. It ignores the approval count and classic branch protection. Someone using your account could still merge a PR, so an administrator checks suspicious releases.',
            'Enable Dependency graph, Dependabot alerts and Dependabot security updates for vulnerability alerts and fix PRs. To assess urgency individually, turn off Grouped security updates and omit security update groups from YAML. Review changes and CI results before merging manually.',
            'Group routine Dependabot version updates weekly to reduce review work. This .github/dependabot.yml example limits GitHub Actions to one open version update PR.',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: 'Renaming or transferring the repository',
          paragraphs: [
            'This platform follows the repository by its GitHub ID, so you do not need to do anything when you rename the repository. The listing moves to the new name within 15 minutes, and links to the old name redirect to the new one.',
            'Do not create another repository with the old name. This platform keeps the old name for the renamed plugin and does not register another repository under it.',
            'If you transfer the repository to another account or organization, the listed release stays listed, and an administrator reviews the next release before listing it.',
            'To change the display name, change name in .soko-kun/config.json and publish a new release.',
          ],
        },
      ],
    },
    security: {
      title: 'Security and disclaimer',
      sections: [
        {
          heading: 'Automated checks',
          paragraphs: [
            'This platform checks every new release before listing it. It lists only releases that pass the checks.',
            {
              list: [
                'Provenance: Every file must have a build provenance attestation. A GitHub Actions workflow verifies its signature. The workflow also confirms that the attestation matches the repository, the release tag, the commit of the tag, and the release workflow recorded for the plugin.',
                'Immutable release: The release must be immutable. Files in an immutable release cannot be replaced after it is published.',
                'Malware lookup: The SHA-256 digest of each file, as published by GitHub, is looked up in MalwareBazaar, a database of known malware samples. Listed files are looked up again regularly.',
                'Changes since the listed release: The changes from the listed release to the new release are checked against rules. A release that matches a rule waits for an administrator to confirm it.',
                'Development practice review: Items that the repository files decide, such as pinned actions and build flags, are checked by rules. Only the items that need reading text, such as how the README explains the data the plugin sends, are judged by an LLM, with facts computed by the catalog. The review does not read the whole source code: the catalog searches the source for network API use and reads a few test files for one criterion. The LLM receives only the first 32,768 characters of the README, so explain the data the plugin sends early in the README. Instructions that turn off a security feature or run a downloaded command are checked in the README, the release notes, and the other documents in the repository, including edits to the release notes after listing. After listing, the README on the default branch is also checked once a day; if a new instruction appears, no version of the plugin is listed until an administrator confirms it. The criteria are based on concerns and recommendations that an OBS plugin developer has published. A release with a serious finding waits for an administrator to confirm it.',
                'License: The license that GitHub detects at the commit of the release tag must be approved by the OSI or certified as free by the FSF, according to the SPDX License List. No LLM is used for this. The condition also applies to releases listed before it was introduced.',
              ],
            },
            'The review criteria are public on GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            'Releases that have not passed the checks are not shown. Until a new release passes, the previously listed release stays listed.',
            'A file reported as malicious suspends the plugin. An administrator can also suspend a release.',
            'Suspended releases are announced on the notices page {{ORIGIN}}/notices with the version, the SHA-256 of each file, and the period they were listed here. The plugin page also shows a warning.',
          ],
        },
        {
          heading: 'Limits of the checks',
          paragraphs: [
            'The malware lookup detects only threats already known to MalwareBazaar. New or targeted malware may not be detected, so use plugins carefully even when nothing is detected.',
            'The digest identifies the file that GitHub served when it was recorded. Compare the SHA-256 of the file you download with the value shown here.',
            'The license check looks only at the license type that GitHub detects from the LICENSE file. It does not check whether the licenses of dependencies and bundled assets are compatible with it.',
            'Paid features, paid external services, and restrictions on bundled assets are declared by the author. This platform does not verify them. The review can find a disagreement with the declarations only in what the README states.',
          ],
        },
        {
          heading: 'Disclaimer',
          paragraphs: [
            'This platform is provided as is, without warranty of any kind, so install plugins at your own risk. The authors of each plugin are responsible for their software.',
            'The license and the declarations shown here are not a warranty either. The license is what GitHub detected, and the declarations are made by the author. Check the conditions of use in the license text and the README of each plugin.',
          ],
        },
      ],
    },
    report: {
      title: 'Report',
      sections: [
        {
          heading: 'Public reports',
          paragraphs: [
            'Report incorrect information or policy issues as an issue in the GitHub repository: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            'Also report incorrect declarations on a plugin page here: paid features, paid external services, restrictions on bundled assets, and the support page.',
          ],
        },
        {
          heading: 'Private reports',
          paragraphs: [
            'Report suspected malware or security problems privately through GitHub private vulnerability reporting: https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            'Reports are reviewed by a person. A report alone does not suspend a listing. When a clear danger is confirmed, the listing is suspended and stays suspended even if the repository changes.',
          ],
        },
        {
          heading: 'Contact',
          paragraphs: ['Send other inquiries to the developer contact shown by the button below.', { contact: true }],
        },
      ],
    },
    terms: {
      title: 'Terms of use',
      sections: [
        {
          heading: 'Scope',
          paragraphs: [
            'Established: November 9, 2026',
            'These terms apply to everyone who uses the website and the MCP endpoint of Plugin Soko-kun (this platform), so use this platform only after agreeing to these terms.',
            'The Japanese version of these terms is authoritative, and other language versions are reference translations.',
          ],
        },
        {
          heading: 'What this platform provides',
          paragraphs: [
            'This platform collects information about OBS Studio plugins from GitHub, lists it, and guides users to files that authors published on GitHub.',
            'This platform does not host files and does not guarantee the safety, quality, or behavior of plugins, so check plugins yourself before using them.',
          ],
        },
        {
          heading: 'Obligations of authors who submit plugins',
          paragraphs: [
            'Authors who submit plugins must follow these rules.',
            {
              list: [
                'Submit only repositories that you administer.',
                'Do not list false information.',
                'Do not distribute malware or programs that harm users.',
                'Do not infringe the rights of others.',
              ],
            },
          ],
        },
        {
          heading: 'Prohibited acts',
          paragraphs: [
            'Do not do any of the following.',
            {
              list: [
                'Disrupt the operation of this platform with mass submissions or requests.',
                'Access the platform without authorization or exploit vulnerabilities.',
                'Interfere with other users or the operator.',
                'Violate laws or regulations.',
              ],
            },
          ],
        },
        {
          heading: 'Suspension and removal of listings',
          paragraphs: [
            'The operator may suspend or remove a listing without prior notice when the operator confirms a violation of these terms or a danger to users.',
          ],
        },
        {
          heading: 'Disclaimer',
          paragraphs: [
            'The operator is not liable for damages arising from the use of this platform or the installation of plugins, except in cases of the operator’s intent or gross negligence.',
            'The operator may change the contents of this platform, or suspend or end it, without notice.',
          ],
        },
        {
          heading: 'Changes to these terms',
          paragraphs: [
            'The operator changes these terms as needed and posts the changed terms and their effective date on this page, so check this page regularly.',
          ],
        },
        {
          heading: 'Governing law and jurisdiction',
          paragraphs: [
            'These terms are governed by the laws of Japan.',
            'The district court having jurisdiction over the operator’s address is the exclusive court of first instance for disputes about these terms or this platform.',
          ],
        },
        {
          heading: 'Contact',
          paragraphs: [
            'Send questions about these terms to the developer contact shown by the button below.',
            { contact: true },
          ],
        },
      ],
    },
    privacy: {
      title: 'Privacy policy',
      sections: [
        {
          heading: 'Privacy policy',
          paragraphs: [
            'The Japanese version of this privacy policy is authoritative, and other language versions are reference translations.',
          ],
        },
        {
          heading: 'What is stored',
          paragraphs: [
            'When you sign in to submit a plugin, the service stores your GitHub user ID and login name, and the GitHub access token needed to check your repository permissions, together with the refresh token used to renew it. The tokens are stored encrypted and are used only to check permissions on the repositories you submit.',
            'To limit abuse, the service stores a one-way hash of your IP address for a short time. Browsing the catalog does not require cookies, except one that remembers your language choice.',
            'Text you send with the Search with Google AI button is not stored by the service. It is passed to Google AI Mode, where the Google Privacy Policy applies.',
          ],
        },
        {
          heading: 'Your choices',
          paragraphs: [
            'You can revoke access at any time in GitHub settings under Applications. To ask for deletion of your data, open a private report as described on the Report page.',
          ],
        },
        {
          heading: 'Contact',
          paragraphs: ['Send other inquiries to the developer contact shown by the button below.', { contact: true }],
        },
      ],
    },
  },
  ja: {
    about: {
      title: '配信プラグイン倉庫くんとは？',
      sections: [
        {
          heading: 'このサービスについて',
          paragraphs: [
            '配信プラグイン倉庫くんは OBS Studio 向けのサードパーティ製プラグインを集めた、独立したオープンなレジストリです。このプラットフォームは OBS Project および OBS Forums と関係のない非公式のサービスです。',
            'このプラットフォームは配布物を保管しません。このプラットフォームは公開されている GitHub リポジトリの情報を記録し、作者が GitHub Releases で公開した配布物へ案内します。',
            'このプラットフォームは配布物を保管しないので、配布物は GitHub から直接ダウンロードしてください。',
            'プラグインの配布物は、GitHub の公開のリリースから無料で入手できます。ソースを公開せず、有料の配布物だけを配るプラグインは掲載しません。',
            'プラグインのページのライセンスと、OSI の承認や FSF の自由の認定の有無は、このプラットフォームが掲載中の版のタグの時点で確かめた結果です。有料の機能・外部の有料サービス・同梱の素材の制限・支援のページは、作者の申告です。このプラットフォームは申告の内容を確かめません。',
          ],
        },
        {
          heading: 'AI エージェントから使う (MCP)',
          paragraphs: [
            'MCP クライアントをこのサイトの /mcp に接続してください。Claude Code では次を実行してください:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'Codex では次を実行してください:',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            '検索と詳細取得については、GitHub サインインなしで使えます。リポジトリを登録するときは、MCP クライアントから GitHub でサインインしてください (Claude Code では /mcp を、Codex では codex mcp login plugin-soko-kun を実行)。なおこのプラットフォーム自体が GitHub リポジトリへの書き込み権限を取得することはありません。',
            '話しかけ方の例:「Windows で動くピッチシフトのプラグインを探して」「この GitHub リポジトリの OBS プラグインを登録して」「自分のプラグインの新しいリリースの掲載の状態を確かめて」',
            'search_plugins の引数 excludePaid を true にすると、有料の機能や外部の有料サービスを申告したプラグインを除きます。excludeRestrictedAssets を true にすると、同梱の素材の制限を申告したプラグインを除きます。どちらの引数も、申告の無いプラグインを除きません。そのため、結果に有料の機能や素材の制限を持つプラグインが残ることがあります。',
          ],
        },
        {
          heading: '開発の支援',
          paragraphs: [
            '配信プラグイン倉庫くんは無料で使えます。運営費と開発を支援していただける場合は、GitHub Sponsors で開発者を支援できます: https://github.com/sponsors/AllegroMoltoV',
            '支援は任意です。支援の有無は、プラグインの掲載と検査に影響しません。',
          ],
        },
      ],
    },
    policy: {
      title: '掲載ポリシー',
      sections: [
        {
          heading: '掲載ポリシー',
          paragraphs: [
            'このプラットフォームは、GitHub リポジトリの管理者である作者が登録し、次の条件をすべて満たしたプラグインを掲載します。',
            {
              list: [
                'リポジトリが GitHub で公開されていて、アーカイブされていないこと。',
                'コードのライセンスが、版のタグの時点で、OSI の承認か FSF の自由の認定を持つこと。このプラットフォームは、GitHub がタグのコミットで検出したライセンスで判定します。OBS Studio のプラグインは libobs とリンクするので、GPL-2.0-or-later か、これと両立するライセンスを選んでください。',
                'リポジトリの直下の CMakeLists.txt が find_package(libobs) などで libobs を参照していて、C または C++ のソースがあること。',
                'GitHub の最新のリリースに、プラグインの配布物が添付されていること。GitHub はリリースにアップロードした配布物に SHA-256 を記録し、このプラットフォームはその値で検査します。',
                '最新のリリースが不変のリリース (immutable release) であること。公開する前に、リポジトリの設定で不変のリリースを有効にしてください。',
                'リリースのすべての配布物に、build provenance の証明があること。リリースのワークフローで actions/attest-build-provenance を使って証明を作ってください。',
                '配布物に exe や msi のインストーラーが無いこと。Windows 向けの配布物は zip で配ってください。',
                'リリースが自動検査を通ること。検査の内容はセキュリティと免責のページに記載しています。',
              ],
            },
            '掲載するのは、GitHub の公開のリリースから無料で入手できる配布物だけです。同じ配布物を GitHub で無料で公開したうえで外部で販売や寄付を受けるプラグインと、一部の機能を作者への支払いで解放するプラグインは掲載できます。',
            'ソースを公開せず、有料の配布物だけを配るプラグインは掲載の対象外です。購入の前に、このプラットフォームが中身を検査できないためです。',
            '開発に AI を使ったかどうかは掲載に影響しません。このプラットフォームはすべてのプラグインに同じ条件を適用し、AI の使用の申告も求めません。',
            'このプラットフォームは掲載によって安全性や品質を認証しないので、各自で確かめてから利用してください。',
          ],
        },
      ],
    },
    submit: {
      title: 'プラグインを登録する',
      sections: [
        {
          heading: '開発済みのプラグインを登録する方へ',
          paragraphs: [
            'AIを接続し、リポジトリの管理権限を持つGitHubアカウントでサインインしてください。ここまでの操作で登録は行われません。登録するには、AIにリポジトリのURLを添えて「このプラグインを登録して」と依頼します。開発支援スキルの導入は任意です。接続手順 {{ORIGIN}}/about?lang=ja#mcp',
          ],
        },
        {
          heading: 'Claude Code でプラグインを作る',
          paragraphs: [
            'OBS Forums の掲載の規約 (2026 年 7 月 29 日更新) は、全部または大部分を AI のコーディングツールで書いたものを掲載しません: https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ このプラットフォームは、AI の使用の有無にかかわらず同じ条件で掲載するので、Claude Code で作ったプラグインも掲載できます。',
            '動画: Claude Code とこのプラットフォームで OBS Studio のプラグインを作り、テストし、公開する流れ: https://youtu.be/fHonQmddp7A 記事 (英語): https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            'Claude Code でプラグインを作る場合は、OBS Studio のプラグインを開発し、公開するまでのプロセスを扱うスキルを入れられます。',
            'ターミナルで次を実行して入れてください。',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            'スキルは、このプラットフォームの掲載の条件と審査の基準にしたがっています: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: '登録できるプラグイン',
          paragraphs: [
            'このプラットフォームは、GitHub リポジトリの管理者である作者が登録した OBS Studio のプラグインを掲載します。登録する前に、リポジトリが次の条件をすべて満たすことを確認してください。',
            {
              list: [
                'リポジトリが GitHub で公開されていて、アーカイブされていないこと。',
                'コードのライセンスが、版のタグの時点で、OSI の承認か FSF の自由の認定を持つこと。このプラットフォームは、GitHub がタグのコミットで検出したライセンスで判定します。OBS Studio のプラグインは libobs とリンクするので、GPL-2.0-or-later か、これと両立するライセンスを選んでください。',
                'リポジトリの直下の CMakeLists.txt が find_package(libobs) などで libobs を参照していて、C または C++ のソースがあること。',
                'GitHub の最新のリリースに、プラグインの配布物が添付されていること。GitHub はリリースにアップロードした配布物に SHA-256 を記録し、このプラットフォームはその値で検査します。',
                '最新のリリースが不変のリリース (immutable release) であること。公開する前に、リポジトリの設定で不変のリリースを有効にしてください。',
                'リリースのすべての配布物に、build provenance の証明があること。リリースのワークフローで actions/attest-build-provenance を使って証明を作ってください。',
                '配布物に exe や msi のインストーラーが無いこと。Windows 向けの配布物は zip で配ってください。',
              ],
            },
            '有料の販売と支援の扱いは次のとおりです。',
            {
              list: [
                '外部での販売と寄付: 同じ配布物を GitHub で無料で公開していれば、外部のストアで販売したり、寄付を受けたりできます。支援や購入のページは、.soko-kun/config.json の supportUrl に書いてください。',
                '一部の機能の有料での解放: 作者への支払いで解放する機能があるプラグインも、.soko-kun/config.json の paidFeatures で申告すれば掲載できます。',
                'ソースを公開しない有料の配布: ソースを公開せず、有料の配布物だけを配るプラグインは対象外です。購入の前に中身を検査できないためです。',
              ],
            },
            '外部のリンクは最初の版から書いてください。supportUrl や、README の購入先・支援先・素材のライセンスのページへのリンクを掲載の後の版で足すと、その版は管理者の確認待ちになります。確認を待つ間は、前に掲載していた版を掲載し続けます。',
          ],
        },
        {
          heading: '公開前の確認',
          paragraphs: [
            'AIにリポジトリのURLを添えて「登録せず、確認だけして」と依頼してください。submit_pluginの確認モードを24時間に5回まで使えます。リリースに関する掲載条件の判定対象はGitHubのLatestです。Latestがないと一部の条件が未判定になります。レビュー対象は既定ブランチの最新コミットです。下書きのZIPを検査した結果ではありません。',
            '必須の準備：不変のリリースを有効にし、ビルドの来歴証明を付けた全配布物を下書きに添付してください。公開後にファイルを追加できません。Windows用の本体をZIPで配布し、exeやmsiのインストーラーを添付しないでください。 {{ORIGIN}}/policy?lang=ja',
            '推奨する点検：ZIPを展開して必要なファイルを確認し、別のOBS Studioで読み込みと動作を試してください。倉庫くんが新版の配布物を検査し、通信APIを探すのは公開後です。未走査だけを理由にREADMEを直す必要はありません。実際に外部へ送るデータと送り先を明記してください。',
            'セキュリティの機能を切らせる案内と、取得したものを実行させるコマンドを探すルールは、「〜しないでください」のように禁じる文にも当たります。',
          ],
        },
        {
          heading: '登録の手順',
          paragraphs: [
            'MCP クライアントを {{ORIGIN}}/mcp に接続してください。Claude Code では次を実行してください:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'MCP クライアントから GitHub のアカウントでサインインしてください。Claude Code では /mcp を実行し、plugin-soko-kun を選んでください。Codex では codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp で接続してから、codex mcp login plugin-soko-kun でサインインしてください。なおこのプラットフォーム自体が GitHub リポジトリへの書き込み権限を取得することはありません。',
            'AI エージェントに登録を頼んでください。話しかけ方の例は「https://github.com/<owner>/<repository> の OBS プラグインを登録して」です。音声フィルターやドックのように、カテゴリも伝えられます。',
          ],
        },
        {
          heading: '登録した後の流れ',
          paragraphs: [
            'このプラットフォームはプラグインを検査待ちで登録します。リリースが検査を通るまで、プラグインは検索とプラグインのページに表示されません。',
            '検査は 15 分ごとに進み、ふつう数時間以内に終わります。',
            '公開から15分以上たったら、AIに「list_my_pluginsでタグv2の掲載状況を確認して」のように依頼してください。作品自体が見つからない場合はURL、サインイン、管理権限を確認します。対象タグだけが見つからない場合はGitHubで公開状態とLatestの指定を確認してください。自動取り込みの対象はLatestです。下書きやプレリリースを含みません。登録済みの作品に再登録は不要です。',
            '所要時間は目安です。次の確認時刻があればその時刻に、なければ時間を置いてAIに再確認を依頼してください。Latestが引き続き表示されない場合の問い合わせには、URL、タグ、公開日時、最終確認日時、分かれば現在の掲載版を添えてください。開発者の連絡先 {{ORIGIN}}/contact?lang=ja',
            '管理者の確認待ちになる版もあります。その版の変更の意図を説明するときは、このプラットフォームのリポジトリの Issue に書いてください: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: '登録が拒否されたとき',
          paragraphs: [
            'AI エージェントが理由のコードと直し方を表示するので、原因を直してから登録し直してください。',
            {
              list: [
                'not_admin: リポジトリの管理権限がありません。リポジトリの管理者に登録を頼んでください。',
                'private_repository、archived_repository: リポジトリを公開するか、アーカイブを解除してください。',
                'no_license: 最新のリリースのタグのコミットに、GitHub が検出できるライセンスのファイルがありません。OSI の承認か FSF の自由の認定を持つライセンスの LICENSE ファイルをリポジトリの直下に置き、新しいリリースを公開してください。OBS Studio のプラグインは libobs とリンクするので、GPL-2.0-or-later か、これと両立するライセンスにしてください。',
                'license_unrecognized: GitHub がライセンスの種類を識別できません。LICENSE にライセンスの標準の本文だけを置いてください。著作権の表示・第三者の告知・素材のライセンスを NOTICE か README へ移し、新しいリリースを公開してください。',
                'license_not_open: ライセンスが、OSI の承認も FSF の自由の認定も持ちません。このプラットフォームは、これらを持つライセンスのプラグインだけを掲載します。ライセンスを変えて、新しいリリースを公開してください。',
                'not_obs_plugin: 直下の CMakeLists.txt で libobs を参照してください。',
                'no_release, no_verifiable_asset: GitHubのLatestと添付した配布物を確認してください。',
                'duplicate: リポジトリは登録済みです。検索からプラグインのページを開いてください。',
                'name_reserved: 掲載中のプラグインが、名前を変える前にこのリポジトリ名を使っていました。掲載中のプラグインが使ったことのない名前にリポジトリ名を変えてから、もう一度登録してください。',
                'rate_limited: 登録は 24 時間に 10 回までです。時間をおいてから登録してください。',
                'invalid_url: リポジトリの URL を https://github.com/<owner>/<repository> の形で指定してください。',
                'not_found: リポジトリが見つかりません。URL と、リポジトリが公開されていることを確認してください。',
                'unsupported_tag: リリースのタグは、英数字・「.」・「-」・「_」だけの 100 文字以内にしてください。',
                'github_unavailable: GitHub が正常に応答しませんでした。時間をおいてから登録してください。',
                'not_immutable: リポジトリの設定で不変のリリースを有効にしてから、新しいリリースを公開してください。',
                'installer_not_allowed: exe と msi の配布物を外してください。Windows 向けは zip で配り、新しいリリースを公開してください。',
                'no_attestation: リリースのワークフローに actions/attest-build-provenance を加え、すべての配布物に証明を付けてください。そのうえで新しいリリースを公開してください。',
              ],
            },
          ],
        },
        {
          heading: 'ロゴと説明の画像',
          paragraphs: [
            '作者は、ロゴと説明の画像を 1 枚ずつ掲載できます。リポジトリの .soko-kun フォルダーに画像を置いてください。',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                'ロゴ: ファイル名を logo にしてください。大きさは 256 KB 以内、縦と横は 1,024 px 以内にしてください。',
                '説明の画像: ファイル名を image にしてください。大きさは 1.5 MB 以内、縦と横は 4,096 px 以内にしてください。GIF はアニメーションとして再生されます。',
              ],
            },
            'このプラットフォームはスクリプトを含められる SVG を受け付けないので、拡張子は png、jpg、jpeg、gif、webp のいずれかにしてください。',
            '画像を変更したら、新しいリリースを公開してください。掲載後に画像を同期します。',
            'このプラットフォームは条件に合わない画像を掲載しないので、画像が表示されないときは条件を確認してください。',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            '作者は .soko-kun/config.json で、表示名と対応 OS を宣言し、有料の機能・外部の有料サービス・同梱の素材の制限・支援のページを申告できます。画像と同じ .soko-kun フォルダーにファイルを置いてください。',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name: 表示名です。1〜60 文字で書いてください。書かないときは、リポジトリ名を表示します。',
                'os: windows・macos・linux を配列で書きます。書くと、このプラットフォームは宣言した OS の配布物と、ファイル名から OS を推定できない配布物を掲載し、ほかの OS と推定した配布物は掲載しません。書かないときは、配布物のファイル名から OS を推定します。',
                'paidFeatures: 作者への支払いで解放する機能があれば true、無ければ false にします。',
                'paidServices: 利用者が別に契約する有料のサービスの名前を、配列で書きます。利用者が自分の有料の API キーを用意するサービスも書いてください。1 件 60 文字以内で、5 件までです。無いときは [] にします。',
                'restrictedAssets: 同梱のモデル・音・フォント・画像のような素材に、商用利用の禁止などの制限があれば true、無ければ false にします。素材ごとの出所とライセンスは、README か NOTICE ファイルに書いてください。',
                'supportUrl: 作者の支援や購入のページの https の URL です。受け付ける宛先は、booth.pm・gumroad.com・itch.io・patreon.com・ko-fi.com とそれぞれのサブドメイン、および https://github.com/sponsors/<アカウント> だけです。',
              ],
            },
            'どの項目も任意です。申告の 4 つの項目が無いときは、プラグインのページと MCP の応答で、作者の申告が無いことを示します。',
            '申告は作者によるもので、このプラットフォームは内容を確かめません。利用規約の「登録する作者が守ること」にある「虚偽の情報を掲載しないこと」は、申告にも当たります。レビューは、README の記述と申告の食い違いを推奨の項目として指摘します。',
            'このプラットフォームは新しいリリースのタグの時点のファイルを読むので、ファイルを変えたときは新しいリリースを公開してください。',
            'JSON として読めないファイルのリリース、name や os の値が条件に合わないリリース、宣言した OS の配布物が無いリリースは掲載しません。申告の 4 つの項目の値が誤っているときは、その項目を申告なしとして扱い、掲載は止めません。誤りは、list_my_plugins と submit_plugin の確認のモードの notices で知らせます。',
            'supportUrl は最初の版から書いてください。掲載の後の版で supportUrl を足すと、その版は管理者の確認待ちになります。',
            '掲載中の版に申告が 1 つも無いときは、list_my_plugins が notices に declarations_missing を返します。掲載は止めません。',
          ],
        },
        {
          heading: '更新と掲載の取り下げ',
          paragraphs: [
            '掲載を更新するときは、GitHub で新しいリリースを公開してください。このプラットフォームは新しいリリースを自動で取り込み、検査を通ったら掲載します。リポジトリの説明から概要も更新します。',
            '新しいリリースが掲載されないときは、AI エージェントに list_my_plugins で理由を確かめさせてください。AI エージェントは理由と直し方を示します。',
            '掲載を取り下げるときは、リポジトリを非公開にするか削除してください。通報ページの方法で取り下げを依頼することもできます。',
          ],
        },
        {
          heading: 'リリースを守る設定',
          paragraphs: [
            'リリースのタグは、既定のブランチのコミットに付けてください。既定のブランチに無いコミットにタグを付けたリリースは、管理者の確認を待ちます。',
            '次の設定を推奨します。掲載に必須の条件ではありません。',
            '既定のブランチのrulesetでPRを必須にし、強制pushと削除を禁止します。個人開発なら承認0人、バイパスなしで自分のPRをマージできます。共同開発では承認も必須にします。審査では組織のrulesetやブランチ名で指定したrulesetも合わせて判定します。承認人数は問いません。従来のブランチ保護は対象外です。第三者があなたのアカウントでPRをマージする危険に備え、疑わしいリリースは管理者が確認します。',
            '脆弱性の通知と修正PRを受け取るため、Dependency graph、Dependabot alerts、Dependabot security updatesを有効にします。緊急度を個別に判断できるよう、Grouped security updatesを無効にし、YAMLでもセキュリティ更新をまとめません。変更内容とCIの結果を確認し、手動でマージします。',
            'Dependabot version updatesで通常の更新を週1回まとめて提案し、レビューの負担を減らします。次の .github/dependabot.yml の例では、GitHub Actionsの通常更新で同時に開くPRを1件に制限します。',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: 'リポジトリの名前の変更と移管',
          paragraphs: [
            'このプラットフォームは GitHub のリポジトリの ID でリポジトリを追うので、リポジトリの名前を変えても作業は要りません。掲載は 15 分以内に新しい名前へ移り、旧い名前へのリンクは新しい名前へ転送されます。',
            '旧い名前で別のリポジトリを作らないでください。旧い名前は、名前を変えたプラグインのためにこのプラットフォームが取っておき、その名前では別のリポジトリを登録しません。',
            'リポジトリを別のアカウントや組織へ移管すると、掲載中のリリースはそのまま掲載し、次のリリースは管理者が確かめてから掲載します。',
            '表示名を変えるときは、.soko-kun/config.json の name を変えて新しいリリースを公開してください。',
          ],
        },
      ],
    },
    security: {
      title: 'セキュリティと免責',
      sections: [
        {
          heading: '自動検査',
          paragraphs: [
            'このプラットフォームは、新しいリリースを掲載する前に検査します。検査を通ったリリースだけを掲載します。',
            {
              list: [
                '証明の照合: すべての配布物に build provenance の証明が必要です。GitHub Actions のワークフローが、証明の署名を検証します。あわせて、証明がリポジトリ・リリースのタグ・タグのコミット・記録したリリースのワークフローと一致することを確かめます。',
                '不変のリリース: リリースが不変であることを確かめます。不変のリリースでは、公開した後に配布物を差し替えられません。',
                'マルウェアの照会: GitHub が公開する配布物の SHA-256 を、既知のマルウェアのデータベースである MalwareBazaar で照会します。掲載中の配布物も定期的に照会し直します。',
                '新しい版の差分: 掲載中のリリースから新しいリリースまでの変更を、ルールで検査します。ルールに当たったリリースは、管理者の確認待ちにします。',
                '開発の実践のレビュー: アクションの固定やビルドの設定のように、リポジトリのファイルで決まる項目はルールで判定します。README でのデータの送信の説明のように、文章を読む必要がある項目だけを、倉庫くんが計算した事実とともに LLM が判定します。ソースのコードの全体は読みません。読むのは、通信の API の使用の検出と、1 つの項目のためのテストのファイル数件です。LLM に渡す README は先頭の 32,768 文字だけのため、プラグインが送るデータの説明は README の前半に書いてください。セキュリティの機能を切らせる案内と、取得したものを実行させるコマンドは、README・リリースノート・リポジトリのほかの文書で照合し、掲載の後のリリースノートの編集も照合します。掲載の後も既定のブランチの README を 1 日 1 回照合し、新しい案内が足されていれば、管理者が確かめるまでプラグインのどの版も掲載しません。基準は、OBS のプラグインの開発者が公開物で述べている懸念と推奨にもとづきます。重大な指摘があるリリースは、管理者の確認待ちにします。',
                'ライセンス: 版のタグのコミットの時点で GitHub が検出したライセンスが、SPDX License List で OSI の承認か FSF の自由の認定を持つことを確かめます。この判定に LLM は使いません。この条件は、条件を足す前に掲載した版にも当てます。',
              ],
            },
            'レビューの基準は GitHub で公開しています: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            '検査を通っていないリリースは表示しません。新しいリリースが検査を通るまでは、前に掲載していたリリースを掲載し続けます。',
            'マルウェアと判定された配布物があると、このプラットフォームはプラグインの掲載を停止します。管理者がリリースを止めることもあります。',
            '止めたリリースは、告知ページ {{ORIGIN}}/notices で、版・配布物の SHA-256・掲載していた期間とともに知らせます。プラグインのページにも警告を表示します。',
          ],
        },
        {
          heading: '検査の限界',
          paragraphs: [
            'マルウェアの照会で検出できるのは、MalwareBazaar に既に知られている脅威だけです。新しいマルウェアや標的型のマルウェアは検出できないことがあるので、検査で何も検出されなくても、注意して利用してください。',
            'SHA-256 は、記録した時点で GitHub が配布していたファイルを表します。ダウンロードしたファイルの SHA-256 をここに示した値と照合してください。',
            'ライセンスの判定は、GitHub が LICENSE ファイルから検出した種類だけを見ます。依存するライブラリや同梱の素材のライセンスとの両立は確かめません。',
            '有料の機能・外部の有料サービス・同梱の素材の制限は、作者の申告です。このプラットフォームは申告を確かめません。レビューが申告との食い違いを見つけられるのは、README に書かれた範囲だけです。',
          ],
        },
        {
          heading: '免責',
          paragraphs: [
            'このプラットフォームは現状のまま提供し、いかなる保証もしないので、プラグインは個人の責任にもとづき導入してください。各プラグインの責任はその作者にあります。',
            'ライセンスと申告の表示も、保証ではありません。ライセンスは GitHub が検出した結果で、申告は作者によるものです。利用の条件は、各プラグインのライセンスの本文と README で確かめてください。',
          ],
        },
      ],
    },
    report: {
      title: '通報',
      sections: [
        {
          heading: '公開でよい通報',
          paragraphs: [
            '誤った情報や掲載ポリシーに関する問題は、GitHub リポジトリの Issues で報告してください: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            'プラグインのページにある作者の申告の誤りも、ここで報告してください。有料の機能・外部の有料サービス・同梱の素材の制限・支援のページの申告が対象です。',
          ],
        },
        {
          heading: '非公開の通報',
          paragraphs: [
            'マルウェアの疑いやセキュリティの問題は、GitHub の Private vulnerability reporting で非公開に通報してください: https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            '管理者は通報を確認してから対応を決めます。このプラットフォームは通報だけでは掲載を停止しません。管理者が明確な危険を確認した場合は掲載を停止し、リポジトリが更新されても停止を続けます。',
          ],
        },
        {
          heading: '連絡先',
          paragraphs: [
            'そのほかの問い合わせは、下のボタンで表示する開発者の連絡先へ送ってください。',
            { contact: true },
          ],
        },
      ],
    },
    terms: {
      title: '利用規約',
      sections: [
        {
          heading: '適用',
          paragraphs: [
            '制定日: 2026 年 11 月 9 日',
            'この利用規約は、配信プラグイン倉庫くん (以下、このプラットフォーム) の Web サイトと MCP エンドポイントを利用するすべての人に適用するので、利用者はこの規約に同意したうえで利用してください。',
            'この規約は日本語版を正とし、ほかの言語版は参考訳です。',
          ],
        },
        {
          heading: 'このプラットフォームが提供するもの',
          paragraphs: [
            'このプラットフォームは、OBS Studio 向けプラグインの情報を GitHub から集めて掲載し、作者が GitHub で公開した配布物へ案内します。',
            'このプラットフォームは配布物を保管せず、プラグインの安全性、品質、動作を保証しないので、利用者は各自の責任で確かめてから利用してください。',
          ],
        },
        {
          heading: '登録する作者が守ること',
          paragraphs: [
            'プラグインを登録する作者は、次のことを守ってください。',
            {
              list: [
                '自分が管理権限を持つリポジトリだけを登録すること。',
                '虚偽の情報を掲載しないこと。',
                'マルウェアや、利用者に害を与えるプログラムを配布しないこと。',
                '第三者の権利を侵害しないこと。',
              ],
            },
          ],
        },
        {
          heading: '禁止する行為',
          paragraphs: [
            '利用者は、次の行為をしないでください。',
            {
              list: [
                '大量の登録や要求で、このプラットフォームの運営を妨げること。',
                '不正アクセスや、脆弱性を悪用すること。',
                'ほかの利用者や運営者を妨害すること。',
                '法令に違反すること。',
              ],
            },
          ],
        },
        {
          heading: '掲載の停止と削除',
          paragraphs: [
            '運営者は、この規約への違反や利用者への危険を確認した場合、事前に通知せずに掲載を停止または削除できます。',
          ],
        },
        {
          heading: '免責',
          paragraphs: [
            '運営者は、このプラットフォームの利用やプラグインの導入によって生じた損害について、運営者の故意または重大な過失による場合を除き、責任を負いません。',
            '運営者は、予告なくこのプラットフォームの内容を変更し、提供を中断または終了することがあります。',
          ],
        },
        {
          heading: '規約の変更',
          paragraphs: [
            '運営者は、必要に応じてこの規約を変更し、変更後の規約と効力が生じる日をこのページに掲載するので、利用者は定期的にこのページを確認してください。',
          ],
        },
        {
          heading: '準拠法と管轄',
          paragraphs: [
            'この規約は日本法に準拠します。',
            'この規約やこのプラットフォームに関する紛争は、運営者の住所地を管轄する地方裁判所を第一審の専属的合意管轄裁判所とします。',
          ],
        },
        {
          heading: '連絡先',
          paragraphs: [
            'この規約についての問い合わせは、下のボタンで表示する開発者の連絡先へ送ってください。',
            { contact: true },
          ],
        },
      ],
    },
    privacy: {
      title: 'プライバシーポリシー',
      sections: [
        {
          heading: 'プライバシーポリシー',
          paragraphs: ['このプライバシーポリシーは日本語版を正とし、ほかの言語版は参考訳です。'],
        },
        {
          heading: '保存する情報',
          paragraphs: [
            'プラグインを登録するためにサインインすると、このプラットフォームは GitHub のユーザー ID とログイン名と、リポジトリの権限の確認に使う GitHub のアクセストークンと、その更新に使うリフレッシュトークンを保存します。このプラットフォームはトークンを暗号化して保存し、登録したリポジトリの権限の確認にだけ使います。',
            'このプラットフォームは乱用を防ぐため、IP アドレスを一方向のハッシュにして短期間保存します。カタログの閲覧では、選んだ言語を覚える cookie のほかは使いません。',
            '「Google AI で検索」のボタンで送った文は、このプラットフォームに保存せず、Google の AI モードへ渡します。Google での扱いには Google のプライバシーポリシーが適用されます。',
          ],
        },
        {
          heading: '利用者ができること',
          paragraphs: [
            'GitHub の設定の Applications から、いつでもアクセスを取り消せます。データの削除を求めるときは、通報ページの方法で非公開の通報を送ってください。',
          ],
        },
        {
          heading: '連絡先',
          paragraphs: [
            'そのほかの問い合わせは、下のボタンで表示する開発者の連絡先へ送ってください。',
            { contact: true },
          ],
        },
      ],
    },
  },
  'zh-Hans': {
    about: {
      title: '什么是配信プラグイン倉庫くん？',
      sections: [
        {
          heading: '关于本服务',
          paragraphs: [
            '配信プラグイン倉庫くん（Plugin Soko-kun）是一个独立、开放的 OBS Studio 第三方插件收录服务。本服务是与 OBS Project 及 OBS Forums 无关的非官方服务。',
            '本服务不保存文件。它记录公开 GitHub 仓库的信息，并引导用户前往作者在 GitHub Releases 发布的文件。',
            '本平台不保存文件，请直接从 GitHub 下载文件。',
            '插件文件可以从 GitHub 的公开发布中免费获取。本平台不收录不公开源代码、只分发付费文件的插件。',
            '插件页面上的许可证，以及它是否获得 OSI 批准或 FSF 自由认定，是本平台在已收录版本的标签时确认的结果。付费功能、付费外部服务、捆绑素材的限制和支持页面由作者申报，本平台不核实申报的内容。',
          ],
        },
        {
          heading: '通过 AI 代理使用（MCP）',
          paragraphs: [
            '将 MCP 客户端连接到本站的 /mcp。在 Claude Code 中运行：',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            '在 Codex 中运行：',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            '搜索和查看详情无需登录 GitHub。提交仓库时，请在 MCP 客户端中使用 GitHub 登录（在 Claude Code 中运行 /mcp，在 Codex 中运行 codex mcp login plugin-soko-kun）。本平台本身不会获得 GitHub 仓库的写入权限。',
            '示例：“帮我找一个能在 Windows 上使用的变调插件”“把这个 GitHub 仓库的 OBS 插件登记上去”“确认我的插件的新版本是否已收录”',
            'search_plugins 支持参数 excludePaid 和 excludeRestrictedAssets。将 excludePaid 设为 true 时，会排除申报了付费功能或付费外部服务的插件；将 excludeRestrictedAssets 设为 true 时，会排除申报了捆绑素材限制的插件。两者都不会排除没有申报的插件，因此结果中仍可能包含有付费功能或素材限制的插件。',
          ],
        },
        {
          heading: '支持开发',
          paragraphs: [
            '配信プラグイン倉庫くん可以免费使用。如果您愿意支持运营费用和开发，可以通过 GitHub Sponsors 赞助开发者：https://github.com/sponsors/AllegroMoltoV',
            '赞助完全自愿，不会影响插件的收录和检查。',
          ],
        },
      ],
    },
    policy: {
      title: '收录政策',
      sections: [
        {
          heading: '收录政策',
          paragraphs: [
            '本平台收录由 GitHub 仓库管理员本人提交、并满足以下全部条件的插件。',
            {
              list: [
                '仓库在 GitHub 上公开，且未归档。',
                '代码的许可证在版本标签时获得 OSI 批准或 FSF 自由认定。本平台使用 GitHub 在标签的提交中检测到的许可证进行判断。OBS Studio 插件会链接 libobs，因此请选择 GPL-2.0-or-later 或与其兼容的许可证。',
                '仓库根目录的 CMakeLists.txt 通过 find_package(libobs) 等方式引用 libobs，且仓库包含 C 或 C++ 源代码。',
                'GitHub 上的最新发布附有插件文件。GitHub 会为上传到发布中的文件记录 SHA-256，本平台使用该值进行检查。',
                '最新发布是不可变发布（immutable release）。发布前，请在仓库设置中启用不可变发布。',
                '发布中的每个文件都有构建来源证明（build provenance attestation）。请在发布工作流中使用 actions/attest-build-provenance 生成证明。',
                '发布中没有 exe 或 msi 安装程序。Windows 版本请以 zip 文件分发。',
                '发布通过自动检查。检查内容见“安全与免责声明”页面。',
              ],
            },
            '本平台只收录可以从 GitHub 的公开发布中免费获取的文件。在 GitHub 上免费公开相同文件、同时在外部销售或接受捐赠的插件，以及通过向作者付费解锁部分功能的插件，都可以收录。',
            '不公开源代码、只分发付费文件的插件不在收录范围内，因为本平台无法在购买前检查其内容。',
            '是否使用 AI 开发不影响收录。所有插件适用相同条件，也不要求申报 AI 的使用。',
            '本平台不会因收录而认证安全性或质量，请自行确认后再使用。',
          ],
        },
      ],
    },
    submit: {
      title: '提交插件',
      sections: [
        {
          heading: '已有插件？',
          paragraphs: [
            '连接 AI，以仓库管理员身份登录 GitHub。这不会登记插件。要登记，请把仓库网址交给 AI 并明确要求登记。开发技能可选。连接步骤 {{ORIGIN}}/about?lang=zh-Hans#mcp',
          ],
        },
        {
          heading: '使用 Claude Code 制作插件',
          paragraphs: [
            'OBS Forums 的资源规定（2026 年 7 月 29 日更新）不接受全部或大部分由 AI 编程工具编写的资源：https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ 本平台无论是否使用 AI 都以相同条件上架，因此用 Claude Code 制作的插件也可以在这里上架。',
            '视频：用 Claude Code 和本平台制作、测试并发布 OBS Studio 插件的流程：https://youtu.be/fHonQmddp7A 文章（英文）：https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            '如果使用 Claude Code 制作插件，可以安装一个技能。它介绍开发并发布 OBS Studio 插件的流程。',
            '在终端中运行以下命令进行安装：',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            '该技能遵循本平台的收录条件和审查标准：https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: '可以提交的插件',
          paragraphs: [
            '本平台收录由 GitHub 仓库管理员本人提交的 OBS Studio 插件。提交前，请确认仓库满足以下全部条件。',
            {
              list: [
                '仓库在 GitHub 上公开，且未归档。',
                '代码的许可证在版本标签时获得 OSI 批准或 FSF 自由认定。本平台使用 GitHub 在标签的提交中检测到的许可证进行判断。OBS Studio 插件会链接 libobs，因此请选择 GPL-2.0-or-later 或与其兼容的许可证。',
                '仓库根目录的 CMakeLists.txt 通过 find_package(libobs) 等方式引用 libobs，且仓库包含 C 或 C++ 源代码。',
                'GitHub 上的最新发布附有插件文件。GitHub 会为上传到发布中的文件记录 SHA-256，本平台使用该值进行检查。',
                '最新发布是不可变发布（immutable release）。发布前，请在仓库设置中启用不可变发布。',
                '发布中的每个文件都有构建来源证明（build provenance attestation）。请在发布工作流中使用 actions/attest-build-provenance 生成证明。',
                '发布中没有 exe 或 msi 安装程序。Windows 版本请以 zip 文件分发。',
              ],
            },
            '付费销售与支持的处理方式如下。',
            {
              list: [
                '在外部销售或接受捐赠：只要在 GitHub 上免费公开相同的文件，也可以在外部商店销售或接受捐赠。请将支持或购买页面写在 .soko-kun/config.json 的 supportUrl 中。',
                '付费解锁部分功能：有通过向作者付费解锁的功能的插件，只要在 .soko-kun/config.json 的 paidFeatures 中申报，也可以收录。',
                '不公开源代码的付费分发：不公开源代码、只分发付费文件的插件不在收录范围内，因为无法在购买前检查其内容。',
              ],
            },
            '请从第一个版本起就写好外部链接。如果在之后的版本中添加 supportUrl，或在 README 中添加指向购买页面、支持页面或素材许可证页面的链接，该版本将等待管理员确认。在此期间，之前收录的版本会继续收录。',
          ],
        },
        {
          heading: '发布前检查',
          paragraphs: [
            '将仓库网址发给 AI，要求“仅检查，不登记”。submit_plugin 检查模式每 24 小时最多 5 次。发布条件依据 GitHub Latest，没有 Latest 时部分条件无法判断。审查针对默认分支的最新提交，不检查草稿 ZIP。',
            '必需：启用不可变发布，将所有带构建来源证明的文件附加到草稿。发布后无法添加文件。Windows 请使用 ZIP，不要附加 exe 或 msi 安装程序。 {{ORIGIN}}/policy?lang=zh-Hans',
            '建议解压检查文件并在独立的 OBS 中试用。新版本文件检查和网络 API 扫描在发布后进行。仅因未扫描无需修改 README。请说明实际发送的数据和目的地。',
            '查找关闭安全功能的说明和运行下载内容的命令的规则，也会匹配告诉用户不要这样做的句子。',
          ],
        },
        {
          heading: '提交步骤',
          paragraphs: [
            '请将 MCP 客户端连接到 {{ORIGIN}}/mcp。在 Claude Code 中请运行：',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            '请在 MCP 客户端中使用 GitHub 账号登录。在 Claude Code 中请运行 /mcp 并选择 plugin-soko-kun。在 Codex 中请先用 codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp 连接，再用 codex mcp login plugin-soko-kun 登录。本平台本身不会获得 GitHub 仓库的写入权限。',
            '请让 AI 代理帮您提交，例如：“把 https://github.com/<owner>/<repository> 的 OBS 插件登记上去”。您也可以告诉代理分类，例如音频滤镜或停靠窗口。',
          ],
        },
        {
          heading: '提交之后',
          paragraphs: [
            '本平台将插件登记为等待检查。在某个发布通过检查之前，插件不会出现在搜索结果中，也没有插件页面。',
            '检查每 15 分钟进行一次，通常在几小时内完成。',
            '发布至少 15 分钟后，请 AI 用 list_my_plugins 核对指定标签。如果找不到插件，请检查网址、登录和管理权限。如果仅缺少标签，请核对发布状态和 GitHub Latest。自动同步仅针对 Latest，不含草稿和预发布。不要重复登记。',
            '时间仅供参考。请按返回的时间复查，未指定时稍后再查。如果 Latest 仍未显示，请提供网址、标签、发布时间、上次检查时间和已知的收录版本。联系开发者 {{ORIGIN}}/contact?lang=zh-Hans',
            '有些发布需要等待管理员确认。如需说明此类发布中的变更，请在本平台的仓库中提交 Issue：https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: '提交被拒绝时',
          paragraphs: [
            'AI 代理会显示原因代码和修改方法，请修正原因后重新提交。',
            {
              list: [
                'not_admin：您没有该仓库的管理权限。请让仓库管理员提交。',
                'private_repository、archived_repository：请公开仓库或取消归档。',
                'no_license：在最新发布标签的提交中，GitHub 找不到许可证文件。请在仓库根目录放置使用获得 OSI 批准或 FSF 自由认定的许可证的 LICENSE 文件，然后发布新版本。OBS Studio 插件会链接 libobs，因此请使用 GPL-2.0-or-later 或与其兼容的许可证。',
                'license_unrecognized：GitHub 无法识别许可证文件。请在 LICENSE 中只保留许可证的标准文本，将版权说明、第三方声明和素材许可证移到 NOTICE 或 README，然后发布新版本。',
                'license_not_open：该许可证既未获得 OSI 批准，也未获得 FSF 自由认定。本平台只收录使用此类许可证的插件。请更改许可证，然后发布新版本。',
                'not_obs_plugin：请在根目录的 CMakeLists.txt 中引用 libobs。',
                'no_release, no_verifiable_asset: 请检查 GitHub Latest 及其附件。',
                'duplicate：该仓库已登记。请通过搜索打开插件页面。',
                'name_reserved：已登记的插件在改名前使用过这个仓库名。请将仓库改为已登记插件从未使用过的名称，然后重新提交。',
                'rate_limited：24 小时内最多提交 10 次。请稍后再试。',
                'invalid_url：请以 https://github.com/<owner>/<repository> 的形式指定仓库 URL。',
                'not_found：找不到该仓库。请确认 URL 以及仓库是否公开。',
                'unsupported_tag：发布标签只能使用字母、数字、“.”、“-”和“_”，且不超过 100 个字符。',
                'github_unavailable：GitHub 未正常响应。请稍后再提交。',
                'not_immutable：请在仓库设置中启用不可变发布，然后发布新版本。',
                'installer_not_allowed：请移除 exe 和 msi 文件。Windows 版本请以 zip 文件分发，然后发布新版本。',
                'no_attestation：请在发布工作流中加入 actions/attest-build-provenance，为每个文件生成证明，然后发布新版本。',
              ],
            },
          ],
        },
        {
          heading: '徽标与说明图片',
          paragraphs: [
            '作者可以各展示一张徽标和说明图片。请将图片放在仓库的 .soko-kun 文件夹中。',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                '徽标：文件名为 logo。请将大小控制在 256 KB 以内，长和宽控制在 1,024 px 以内。',
                '说明图片：文件名为 image。请将大小控制在 1.5 MB 以内，长和宽控制在 4,096 px 以内。GIF 会以动画形式播放。',
              ],
            },
            '本平台不接受可包含脚本的 SVG，因此请使用 png、jpg、jpeg、gif 或 webp 扩展名。',
            '更改图片后请发布新版本。平台会在该版本上架后同步图片。',
            '本平台不显示不符合条件的图片，因此如果图片未显示，请检查条件。',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            '作者可以在 .soko-kun/config.json 中声明显示名称和支持的操作系统，并申报付费功能、付费外部服务、捆绑素材的限制和支持页面。请将该文件放在与图片相同的 .soko-kun 文件夹中。',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name：显示名称，1 到 60 个字符。未填写时，本平台显示仓库名称。',
                'os：由 windows、macos、linux 组成的数组。填写后，本平台收录所声明操作系统的文件以及无法从文件名推断操作系统的文件，不收录推断为其他操作系统的文件。未填写时，本平台根据文件名推断操作系统。',
                'paidFeatures：如果有通过向作者付费解锁的功能，填 true，否则填 false。',
                'paidServices：用户需要另行订阅的付费服务名称的数组，包括需要用户自备付费 API 密钥的服务。最多 5 项，每项不超过 60 个字符。没有时填 []。',
                'restrictedAssets：如果模型、声音、字体、图片等捆绑素材有禁止商用等限制，填 true，否则填 false。请在 README 或 NOTICE 文件中写明每个捆绑素材的来源和许可证。',
                'supportUrl：作者的支持或购买页面的 https URL。只接受 booth.pm、gumroad.com、itch.io、patreon.com、ko-fi.com 及其子域名，以及 https://github.com/sponsors/<账号>。',
              ],
            },
            '所有字段都是可选的。没有这四项申报时，插件页面和 MCP 的响应会显示作者未申报。',
            '申报由作者做出，本平台不核实其内容。使用条款中作者须遵守的“不发布虚假信息”也适用于申报。审查会将 README 与申报不一致之处作为建议项目指出。',
            '本平台读取每个新发布标签时的该文件，因此更改文件后请发布新的版本。',
            '如果文件不是有效的 JSON、name 或 os 不符合条件，或没有所声明操作系统的文件，本平台不会收录该发布。四项申报的值有误时，本平台将该项视为未申报，不会因此停止收录，并通过 list_my_plugins 和 submit_plugin 检查模式的 notices 告知。',
            '请从第一个版本起写好 supportUrl。在之后的版本中添加 supportUrl，该版本将等待管理员确认。',
            '已收录的版本没有任何申报时，list_my_plugins 会在 notices 中返回 declarations_missing。这不会停止收录。',
          ],
        },
        {
          heading: '更新与撤下',
          paragraphs: [
            '更新收录内容时，请在 GitHub 上发布新版本。本平台会自动获取新版本，并在通过检查后收录。本平台也会根据仓库说明更新简介。',
            '如果新版本未被收录，请让 AI 代理用 list_my_plugins 确认。代理会显示原因和修改方法。',
            '撤下收录时，请将仓库设为私有或删除仓库。您也可以按举报页面的方法申请撤下。',
          ],
        },
        {
          heading: '保护你的发布',
          paragraphs: [
            '请把发布的标签打在默认分支的提交上。标签指向不在默认分支上的提交的发布，会等待管理员确认。',
            '以下设置为建议，不是上架条件。',
            '通过默认分支的规则集要求所有更改都经过拉取请求（PR），并禁止强制推送和删除。独立开发时，将所需批准数设为 0，不设置绕过权限，即可合并自己的 PR。多人协作时建议要求批准。审查会合并所有适用的规则集，包括组织规则集和按分支名称指定的规则集，不考虑批准人数或传统分支保护。由于他人仍可能使用你的账号合并 PR，管理员会检查可疑发布。',
            '启用 Dependency graph、Dependabot alerts 和 Dependabot security updates，接收漏洞通知和修复 PR。为单独判断紧急程度，请关闭 Grouped security updates，也不要在 YAML 中对安全更新分组。检查更改和 CI 结果后手动合并。',
            '使用 Dependabot version updates 每周将常规更新归入同一个 PR，减少审查工作。以下 .github/dependabot.yml 示例将 GitHub Actions 常规更新的未合并 PR 限制为一个。',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: '重命名或转移仓库',
          paragraphs: [
            '本平台通过 GitHub 的仓库 ID 跟踪仓库，因此重命名仓库时无需任何操作。收录会在 15 分钟内转到新名称，指向旧名称的链接会重定向到新名称。',
            '请不要用旧名称创建另一个仓库。本平台会为已重命名的插件保留旧名称，不会以该名称收录其他仓库。',
            '如果将仓库转移到其他账号或组织，已收录的版本会继续收录，下一个版本由管理员确认后再收录。',
            '要更改显示名称，请修改 .soko-kun/config.json 中的 name 并发布新版本。',
          ],
        },
      ],
    },
    security: {
      title: '安全与免责声明',
      sections: [
        {
          heading: '自动检查',
          paragraphs: [
            '本平台在收录每个新发布之前都会进行检查，只收录通过检查的发布。',
            {
              list: [
                '来源证明：每个文件都必须有构建来源证明。GitHub Actions 工作流会验证其签名，并确认证明与仓库、发布标签、标签的提交以及为该插件记录的发布工作流一致。',
                '不可变发布：发布必须是不可变的。不可变发布中的文件在发布后无法替换。',
                '恶意软件查询：在已知恶意软件数据库 MalwareBazaar 中查询 GitHub 公布的每个文件的 SHA-256。已收录的文件也会定期重新查询。',
                '与已收录发布的差异：按规则检查从已收录发布到新发布的变更。符合规则的发布将等待管理员确认。',
                '开发实践审查：由仓库文件即可判定的项目（例如 Action 的固定和构建设置）按规则判定。只有需要阅读文字的项目（例如 README 中对插件发送数据的说明）才由 LLM 结合本服务计算的事实进行判定。不会完整阅读源代码：本服务只在源代码中查找网络 API 的使用，并为一个项目读取少量测试文件。LLM 只会收到 README 的前 32,768 个字符，因此请在 README 的前半部分说明插件发送的数据。关闭安全功能的说明和运行下载内容的命令，会在 README、发布说明和仓库中的其他文档中检查，包括上架后对发布说明的编辑。上架后，每天还会检查一次默认分支的 README；如果出现新的此类说明，在管理员确认之前，该插件的任何版本都不会上架。审查标准基于一位 OBS 插件开发者公开发表的担忧与建议。有严重问题的发布将等待管理员确认。',
                '许可证：确认 GitHub 在发布标签的提交中检测到的许可证，按照 SPDX License List 获得 OSI 批准或 FSF 自由认定。此项判断不使用 LLM。此条件也适用于在引入之前已收录的发布。',
              ],
            },
            '审查标准在 GitHub 上公开：https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            '未通过检查的发布不会显示。在新发布通过检查之前，之前收录的发布将继续收录。',
            '如有文件被判定为恶意软件，将暂停该插件的收录。管理员也可能暂停某个发布。',
            '被暂停的发布会在公告页面 {{ORIGIN}}/notices 上公布，并附上版本、每个文件的 SHA-256 以及在本平台收录的期间。插件页面也会显示警告。',
          ],
        },
        {
          heading: '检查的局限',
          paragraphs: [
            '恶意软件查询只能检出 MalwareBazaar 中已知的威胁。新型或定向的恶意软件可能无法检出，因此即使未检出任何问题，也请谨慎使用。',
            'SHA-256 代表记录时 GitHub 提供的文件。请将下载文件的 SHA-256 与此处显示的值进行比对。',
            '许可证检查只看 GitHub 从 LICENSE 文件检测到的许可证类型，不确认依赖库和捆绑素材的许可证是否与其兼容。',
            '付费功能、付费外部服务和捆绑素材的限制由作者申报，本平台不核实。审查只能在 README 写明的范围内发现与申报的不一致。',
          ],
        },
        {
          heading: '免责声明',
          paragraphs: [
            '本服务按现状提供，不作任何保证。安装插件的风险由用户自行承担。各插件由其作者负责。',
            '许可证和申报的显示也不构成保证。许可证是 GitHub 检测的结果，申报由作者做出。请通过各插件的许可证正文和 README 自行确认使用条件。',
          ],
        },
      ],
    },
    report: {
      title: '举报',
      sections: [
        {
          heading: '公开举报',
          paragraphs: [
            '错误信息或收录政策相关问题，请在 GitHub 仓库的 Issues 中提交：https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            '插件页面上作者申报的错误，例如付费功能、付费外部服务、捆绑素材的限制和支持页面，也请在这里报告。',
          ],
        },
        {
          heading: '非公开举报',
          paragraphs: [
            '疑似恶意软件或安全问题，请通过 GitHub 的 Private vulnerability reporting 非公开举报：https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            '举报由人工确认。仅凭举报不会暂停收录。确认存在明确危险时将暂停收录，即使仓库更新也会继续暂停。',
          ],
        },
        { heading: '联系方式', paragraphs: ['其他咨询请发送至点击下方按钮显示的开发者联系方式。', { contact: true }] },
      ],
    },
    terms: {
      title: '使用条款',
      sections: [
        {
          heading: '适用范围',
          paragraphs: [
            '制定日期：2026 年 11 月 9 日',
            '本条款适用于所有使用配信プラグイン倉庫くん（以下称本平台）网站和 MCP 端点的人，请在同意本条款后使用本平台。',
            '本条款以日文版为准，其他语言版本仅供参考。',
          ],
        },
        {
          heading: '本平台提供的内容',
          paragraphs: [
            '本平台从 GitHub 收集并收录 OBS Studio 插件的信息，并引导用户前往作者在 GitHub 上发布的文件。',
            '本平台不保存文件，也不保证插件的安全性、质量和运行，请用户自行确认后再使用。',
          ],
        },
        {
          heading: '提交插件的作者须遵守的事项',
          paragraphs: [
            '提交插件的作者请遵守以下事项。',
            {
              list: [
                '只提交自己拥有管理权限的仓库。',
                '不发布虚假信息。',
                '不分发恶意软件或会伤害用户的程序。',
                '不侵犯第三方的权利。',
              ],
            },
          ],
        },
        {
          heading: '禁止行为',
          paragraphs: [
            '用户请勿进行以下行为。',
            {
              list: [
                '以大量提交或请求妨碍本平台的运营。',
                '进行未经授权的访问或利用漏洞。',
                '妨碍其他用户或运营者。',
                '违反法律法规。',
              ],
            },
          ],
        },
        {
          heading: '收录的暂停与删除',
          paragraphs: ['运营者确认违反本条款或对用户存在危险时，可以不经事先通知暂停或删除收录。'],
        },
        {
          heading: '免责',
          paragraphs: [
            '对于因使用本平台或安装插件而产生的损害，除运营者故意或重大过失的情形外，运营者不承担责任。',
            '运营者可能在不预先通知的情况下变更本平台的内容，或中断、终止提供。',
          ],
        },
        {
          heading: '条款的变更',
          paragraphs: ['运营者会根据需要变更本条款，并在本页面公布变更后的条款及生效日期，请用户定期查看本页面。'],
        },
        {
          heading: '准据法与管辖',
          paragraphs: [
            '本条款以日本法律为准据法。',
            '与本条款或本平台有关的纠纷，以管辖运营者住所地的地方法院为第一审专属协议管辖法院。',
          ],
        },
        {
          heading: '联系方式',
          paragraphs: ['关于本条款的咨询请发送至点击下方按钮显示的开发者联系方式。', { contact: true }],
        },
      ],
    },
    privacy: {
      title: '隐私政策',
      sections: [
        { heading: '隐私政策', paragraphs: ['本隐私政策以日文版为准，其他语言版本仅供参考。'] },
        {
          heading: '保存的信息',
          paragraphs: [
            '为提交插件而登录时，本服务会保存您的 GitHub 用户 ID 和登录名，以及用于确认仓库权限的 GitHub 访问令牌和用于更新该令牌的刷新令牌。令牌加密保存，仅用于确认您所提交仓库的权限。',
            '为防止滥用，本服务会将 IP 地址进行单向哈希后短期保存。浏览目录时，除记住语言选择的 cookie 外不使用其他 cookie。',
            '通过“用 Google AI 搜索”按钮发送的文字不会保存在本服务中，而是传给 Google 的 AI 模式，并适用 Google 的隐私政策。',
          ],
        },
        {
          heading: '您可以做的事',
          paragraphs: [
            '您可以随时在 GitHub 设置的 Applications 中撤销访问权限。如需删除数据，请按举报页面的方法提交非公开举报。',
          ],
        },
        { heading: '联系方式', paragraphs: ['其他咨询请发送至点击下方按钮显示的开发者联系方式。', { contact: true }] },
      ],
    },
  },
  'zh-Hant': {
    about: {
      title: '什麼是配信プラグイン倉庫くん？',
      sections: [
        {
          heading: '關於本服務',
          paragraphs: [
            '配信プラグイン倉庫くん（Plugin Soko-kun）是一個獨立、開放的 OBS Studio 第三方外掛收錄服務。本服務是與 OBS Project 及 OBS Forums 無關的非官方服務。',
            '本服務不保存檔案。它記錄公開 GitHub 儲存庫的資訊，並引導使用者前往作者在 GitHub Releases 發布的檔案。',
            '本平台不保存檔案，請直接從 GitHub 下載檔案。',
            '外掛檔案可以從 GitHub 的公開發行中免費取得。本平台不收錄不公開原始碼、只散布付費檔案的外掛。',
            '外掛頁面上的授權，以及它是否獲得 OSI 核准或 FSF 自由認定，是本平台在已收錄版本的標籤時確認的結果。付費功能、付費外部服務、隨附素材的限制和贊助頁面由作者申報，本平台不核實申報的內容。',
          ],
        },
        {
          heading: '透過 AI 代理使用（MCP）',
          paragraphs: [
            '將 MCP 用戶端連接到本站的 /mcp。在 Claude Code 中執行：',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            '在 Codex 中執行：',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            '搜尋與查看詳情無需登入 GitHub。提交儲存庫時，請在 MCP 用戶端中以 GitHub 登入（在 Claude Code 中執行 /mcp，在 Codex 中執行 codex mcp login plugin-soko-kun）。本平台本身不會取得 GitHub 儲存庫的寫入權限。',
            '範例：「幫我找一個能在 Windows 上使用的變調外掛」「把這個 GitHub 儲存庫的 OBS 外掛登記上去」「確認我的外掛的新版本是否已收錄」',
            'search_plugins 支援參數 excludePaid 和 excludeRestrictedAssets。將 excludePaid 設為 true 時，會排除申報了付費功能或付費外部服務的外掛；將 excludeRestrictedAssets 設為 true 時，會排除申報了隨附素材限制的外掛。兩者都不會排除沒有申報的外掛，因此結果中仍可能包含有付費功能或素材限制的外掛。',
          ],
        },
        {
          heading: '支持開發',
          paragraphs: [
            '配信プラグイン倉庫くん可以免費使用。如果您願意支持營運費用和開發，可以透過 GitHub Sponsors 贊助開發者：https://github.com/sponsors/AllegroMoltoV',
            '贊助完全自願，不會影響外掛的收錄和檢查。',
          ],
        },
      ],
    },
    policy: {
      title: '收錄政策',
      sections: [
        {
          heading: '收錄政策',
          paragraphs: [
            '本平台收錄由 GitHub 儲存庫管理員本人提交、並滿足以下全部條件的外掛。',
            {
              list: [
                '儲存庫在 GitHub 上公開，且未封存。',
                '程式碼的授權在版本標籤時獲得 OSI 核准或 FSF 自由認定。本平台使用 GitHub 在標籤的提交中偵測到的授權進行判斷。OBS Studio 外掛會連結 libobs，因此請選擇 GPL-2.0-or-later 或與其相容的授權。',
                '儲存庫根目錄的 CMakeLists.txt 透過 find_package(libobs) 等方式參照 libobs，且儲存庫包含 C 或 C++ 原始碼。',
                'GitHub 上的最新發行附有外掛檔案。GitHub 會為上傳到發行中的檔案記錄 SHA-256，本平台使用該值進行檢查。',
                '最新發行是不可變發行（immutable release）。發布前，請在儲存庫設定中啟用不可變發行。',
                '發行中的每個檔案都有建置來源證明（build provenance attestation）。請在發行工作流程中使用 actions/attest-build-provenance 產生證明。',
                '發行中沒有 exe 或 msi 安裝程式。Windows 版本請以 zip 檔案發布。',
                '發行通過自動檢查。檢查內容請見「安全與免責聲明」頁面。',
              ],
            },
            '本平台只收錄可以從 GitHub 的公開發行中免費取得的檔案。在 GitHub 上免費公開相同檔案、同時在外部販售或接受捐贈的外掛，以及透過向作者付費解鎖部分功能的外掛，都可以收錄。',
            '不公開原始碼、只散布付費檔案的外掛不在收錄範圍內，因為本平台無法在購買前檢查其內容。',
            '是否使用 AI 開發不影響收錄。所有外掛適用相同條件，也不要求申報 AI 的使用。',
            '本平台不會因收錄而認證安全性或品質，請自行確認後再使用。',
          ],
        },
      ],
    },
    submit: {
      title: '提交外掛',
      sections: [
        {
          heading: '已有外掛？',
          paragraphs: [
            '連接 AI，以儲存庫管理員身分登入 GitHub。此操作不會登記外掛。要登記，請將儲存庫網址交給 AI 並明確要求登記。開發技能可選。連線步驟 {{ORIGIN}}/about?lang=zh-Hant#mcp',
          ],
        },
        {
          heading: '使用 Claude Code 製作外掛',
          paragraphs: [
            'OBS Forums 的資源規定（2026 年 7 月 29 日更新）不接受全部或大部分由 AI 程式設計工具撰寫的資源：https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ 本平台無論是否使用 AI 都以相同條件上架，因此用 Claude Code 製作的外掛也可以在這裡上架。',
            '影片：用 Claude Code 和本平台製作、測試並發布 OBS Studio 外掛的流程：https://youtu.be/fHonQmddp7A 文章（英文）：https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            '如果使用 Claude Code 製作外掛，可以安裝一個技能。它介紹開發並發布 OBS Studio 外掛的流程。',
            '在終端機中執行以下指令進行安裝：',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            '該技能遵循本平台的收錄條件與審查標準：https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: '可以提交的外掛',
          paragraphs: [
            '本平台收錄由 GitHub 儲存庫管理員本人提交的 OBS Studio 外掛。提交前，請確認儲存庫滿足以下全部條件。',
            {
              list: [
                '儲存庫在 GitHub 上公開，且未封存。',
                '程式碼的授權在版本標籤時獲得 OSI 核准或 FSF 自由認定。本平台使用 GitHub 在標籤的提交中偵測到的授權進行判斷。OBS Studio 外掛會連結 libobs，因此請選擇 GPL-2.0-or-later 或與其相容的授權。',
                '儲存庫根目錄的 CMakeLists.txt 透過 find_package(libobs) 等方式參照 libobs，且儲存庫包含 C 或 C++ 原始碼。',
                'GitHub 上的最新發行附有外掛檔案。GitHub 會為上傳到發行中的檔案記錄 SHA-256，本平台使用該值進行檢查。',
                '最新發行是不可變發行（immutable release）。發布前，請在儲存庫設定中啟用不可變發行。',
                '發行中的每個檔案都有建置來源證明（build provenance attestation）。請在發行工作流程中使用 actions/attest-build-provenance 產生證明。',
                '發行中沒有 exe 或 msi 安裝程式。Windows 版本請以 zip 檔案發布。',
              ],
            },
            '付費販售與贊助的處理方式如下。',
            {
              list: [
                '在外部販售或接受捐贈：只要在 GitHub 上免費公開相同的檔案，也可以在外部商店販售或接受捐贈。請將贊助或購買頁面寫在 .soko-kun/config.json 的 supportUrl 中。',
                '付費解鎖部分功能：有透過向作者付費解鎖之功能的外掛，只要在 .soko-kun/config.json 的 paidFeatures 中申報，也可以收錄。',
                '不公開原始碼的付費散布：不公開原始碼、只散布付費檔案的外掛不在收錄範圍內，因為無法在購買前檢查其內容。',
              ],
            },
            '請從第一個版本起就寫好外部連結。如果在之後的版本中新增 supportUrl，或在 README 中新增指向購買頁面、贊助頁面或素材授權頁面的連結，該版本將等待管理員確認。在此期間，之前收錄的版本會繼續收錄。',
          ],
        },
        {
          heading: '發布前檢查',
          paragraphs: [
            '將儲存庫網址交給 AI，要求「只檢查，不登記」。submit_plugin 檢查模式每 24 小時最多 5 次。發行條件依據 GitHub Latest，沒有 Latest 時部分條件無法判定。審查針對預設分支的最新提交，不檢查草稿 ZIP。',
            '必要：啟用不可變發行，將所有附有建置來源證明的檔案附加至草稿。發布後無法新增檔案。Windows 請使用 ZIP，不要附加 exe 或 msi 安裝程式。 {{ORIGIN}}/policy?lang=zh-Hant',
            '建議解壓縮後檢查檔案並在獨立的 OBS 中試用。新版本檔案檢查和網路 API 掃描在發布後執行。僅因未掃描無須修改 README。請說明實際傳送的資料及目的地。',
            '尋找關閉安全功能的說明和執行下載內容的指令的規則，也會比對告訴使用者不要這樣做的句子。',
          ],
        },
        {
          heading: '提交步驟',
          paragraphs: [
            '請將 MCP 用戶端連接到 {{ORIGIN}}/mcp。在 Claude Code 中請執行：',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            '請在 MCP 用戶端中以 GitHub 帳號登入。在 Claude Code 中請執行 /mcp 並選擇 plugin-soko-kun。在 Codex 中請先用 codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp 連接，再用 codex mcp login plugin-soko-kun 登入。本平台本身不會取得 GitHub 儲存庫的寫入權限。',
            '請讓 AI 代理幫您提交，例如：「把 https://github.com/<owner>/<repository> 的 OBS 外掛登記上去」。您也可以告訴代理分類，例如音訊濾鏡或停駐視窗。',
          ],
        },
        {
          heading: '提交之後',
          paragraphs: [
            '本平台將外掛登記為等待檢查。在某個發行通過檢查之前，外掛不會出現在搜尋結果中，也沒有外掛頁面。',
            '檢查每 15 分鐘進行一次，通常在幾小時內完成。',
            '發布至少 15 分鐘後，請 AI 用 list_my_plugins 核對指定標籤。找不到外掛時，請檢查網址、登入與管理權限。僅缺少標籤時，請確認發布狀態與 GitHub Latest。自動同步僅針對 Latest，不含草稿與預先發行版。請勿重複登記。',
            '時間僅供參考。請按指定時間再查，未指定時稍後再查。若 Latest 仍未顯示，請提供網址、標籤、發布時間、上次檢查時間和已知的收錄版本。聯絡開發者 {{ORIGIN}}/contact?lang=zh-Hant',
            '有些發行需要等待管理員確認。如需說明此類發行中的變更，請在本平台的儲存庫中提出 Issue：https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: '提交被拒絕時',
          paragraphs: [
            'AI 代理會顯示原因代碼與修改方法，請修正原因後重新提交。',
            {
              list: [
                'not_admin：您沒有該儲存庫的管理權限。請讓儲存庫管理員提交。',
                'private_repository、archived_repository：請公開儲存庫或解除封存。',
                'no_license：在最新發行標籤的提交中，GitHub 找不到授權檔案。請在儲存庫根目錄放置使用獲得 OSI 核准或 FSF 自由認定之授權的 LICENSE 檔案，然後發布新版本。OBS Studio 外掛會連結 libobs，因此請使用 GPL-2.0-or-later 或與其相容的授權。',
                'license_unrecognized：GitHub 無法識別授權檔案。請在 LICENSE 中只保留授權的標準文字，將著作權聲明、第三方聲明和素材授權移到 NOTICE 或 README，然後發布新版本。',
                'license_not_open：該授權既未獲得 OSI 核准，也未獲得 FSF 自由認定。本平台只收錄使用此類授權的外掛。請變更授權，然後發布新版本。',
                'not_obs_plugin：請在根目錄的 CMakeLists.txt 中參照 libobs。',
                'no_release, no_verifiable_asset: 請檢查 GitHub Latest 及其附件。',
                'duplicate：該儲存庫已登記。請透過搜尋開啟外掛頁面。',
                'name_reserved：已登記的外掛在改名前使用過這個儲存庫名稱。請將儲存庫改為已登記外掛從未使用過的名稱，然後重新提交。',
                'rate_limited：24 小時內最多提交 10 次。請稍後再試。',
                'invalid_url：請以 https://github.com/<owner>/<repository> 的形式指定儲存庫 URL。',
                'not_found：找不到該儲存庫。請確認 URL 以及儲存庫是否公開。',
                'unsupported_tag：發行標籤只能使用字母、數字、「.」、「-」和「_」，且不超過 100 個字元。',
                'github_unavailable：GitHub 未正常回應。請稍後再提交。',
                'not_immutable：請在儲存庫設定中啟用不可變發行，然後發布新版本。',
                'installer_not_allowed：請移除 exe 和 msi 檔案。Windows 版本請以 zip 檔案發布，然後發布新版本。',
                'no_attestation：請在發行工作流程中加入 actions/attest-build-provenance，為每個檔案產生證明，然後發布新版本。',
              ],
            },
          ],
        },
        {
          heading: '標誌與說明圖片',
          paragraphs: [
            '作者可以各展示一張標誌和說明圖片。請將圖片放在儲存庫的 .soko-kun 資料夾中。',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                '標誌：檔案名稱為 logo。請將大小控制在 256 KB 以內，長和寬控制在 1,024 px 以內。',
                '說明圖片：檔案名稱為 image。請將大小控制在 1.5 MB 以內，長和寬控制在 4,096 px 以內。GIF 會以動畫形式播放。',
              ],
            },
            '本平台不接受可包含指令碼的 SVG，因此請使用 png、jpg、jpeg、gif 或 webp 副檔名。',
            '變更圖片後請發布新版本。平台會在該版本上架後同步圖片。',
            '本平台不顯示不符合條件的圖片，因此若圖片未顯示，請檢查條件。',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            '作者可以在 .soko-kun/config.json 中宣告顯示名稱和支援的作業系統，並申報付費功能、付費外部服務、隨附素材的限制和贊助頁面。請將該檔案放在與圖片相同的 .soko-kun 資料夾中。',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name：顯示名稱，1 到 60 個字元。未填寫時，本平台顯示儲存庫名稱。',
                'os：由 windows、macos、linux 組成的陣列。填寫後，本平台收錄所宣告作業系統的檔案以及無法從檔案名稱推斷作業系統的檔案，不收錄推斷為其他作業系統的檔案。未填寫時，本平台根據檔案名稱推斷作業系統。',
                'paidFeatures：如果有透過向作者付費解鎖的功能，填 true，否則填 false。',
                'paidServices：使用者需要另行訂閱的付費服務名稱的陣列，包括需要使用者自備付費 API 金鑰的服務。最多 5 項，每項不超過 60 個字元。沒有時填 []。',
                'restrictedAssets：如果模型、聲音、字型、圖片等隨附素材有禁止商用等限制，填 true，否則填 false。請在 README 或 NOTICE 檔案中寫明每個隨附素材的來源和授權。',
                'supportUrl：作者的贊助或購買頁面的 https URL。只接受 booth.pm、gumroad.com、itch.io、patreon.com、ko-fi.com 及其子網域，以及 https://github.com/sponsors/<帳號>。',
              ],
            },
            '所有欄位都是選填的。沒有這四項申報時，外掛頁面和 MCP 的回應會顯示作者未申報。',
            '申報由作者做出，本平台不核實其內容。使用條款中作者須遵守的「不刊登不實資訊」也適用於申報。審查會將 README 與申報不一致之處作為建議項目指出。',
            '本平台讀取每個新發行標籤時的該檔案，因此變更檔案後請發布新的版本。',
            '若檔案不是有效的 JSON、name 或 os 不符合條件，或沒有所宣告作業系統的檔案，本平台不會收錄該發行。四項申報的值有誤時，本平台將該項視為未申報，不會因此停止收錄，並透過 list_my_plugins 和 submit_plugin 檢查模式的 notices 告知。',
            '請從第一個版本起寫好 supportUrl。在之後的版本中新增 supportUrl，該版本將等待管理員確認。',
            '已收錄的版本沒有任何申報時，list_my_plugins 會在 notices 中回傳 declarations_missing。這不會停止收錄。',
          ],
        },
        {
          heading: '更新與撤下',
          paragraphs: [
            '更新收錄內容時，請在 GitHub 上發布新版本。本平台會自動取得新版本，並在通過檢查後收錄。本平台也會根據儲存庫說明更新簡介。',
            '若新版本未被收錄，請讓 AI 代理以 list_my_plugins 確認。代理會顯示原因與修改方法。',
            '撤下收錄時，請將儲存庫設為私人或刪除儲存庫。您也可以依檢舉頁面的方法申請撤下。',
          ],
        },
        {
          heading: '保護你的發行版本',
          paragraphs: [
            '請把發行版本的標籤打在預設分支的提交上。標籤指向不在預設分支上的提交的發行版本，會等待管理員確認。',
            '以下設定為建議，並非上架條件。',
            '在預設分支的規則集中要求所有變更都透過拉取要求（PR），並禁止強制推送與刪除。獨自開發時，將所需核准數設為 0，不設略過權限，就能合併自己的 PR。多人協作時建議要求核准。審查會合併所有適用的規則集，包括組織規則集及依分支名稱指定的規則集，不計核准人數與傳統分支保護。由於他人仍可能使用你的帳號合併 PR，管理員會檢查可疑的發行版本。',
            '啟用 Dependency graph、Dependabot alerts 與 Dependabot security updates，接收漏洞通知和修正 PR。為了個別判斷緊急程度，請關閉 Grouped security updates，也不要在 YAML 中將安全性更新分組。檢查變更和 CI 結果後手動合併。',
            '使用 Dependabot version updates 每週將一般更新集中在一個 PR，減少審查工作。以下 .github/dependabot.yml 範例將 GitHub Actions 一般更新的待處理 PR 限制為一個。',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: '重新命名或轉移儲存庫',
          paragraphs: [
            '本平台透過 GitHub 的儲存庫 ID 追蹤儲存庫，因此重新命名儲存庫時不需要任何操作。收錄會在 15 分鐘內移到新名稱，指向舊名稱的連結會轉址到新名稱。',
            '請不要用舊名稱建立另一個儲存庫。本平台會為已重新命名的外掛保留舊名稱，不會以該名稱收錄其他儲存庫。',
            '如果將儲存庫轉移到其他帳號或組織，已收錄的版本會繼續收錄，下一個版本由管理員確認後再收錄。',
            '要變更顯示名稱，請修改 .soko-kun/config.json 中的 name 並發布新版本。',
          ],
        },
      ],
    },
    security: {
      title: '安全與免責聲明',
      sections: [
        {
          heading: '自動檢查',
          paragraphs: [
            '本平台在收錄每個新發行之前都會進行檢查，只收錄通過檢查的發行。',
            {
              list: [
                '來源證明：每個檔案都必須有建置來源證明。GitHub Actions 工作流程會驗證其簽章，並確認證明與儲存庫、發行標籤、標籤的提交以及為該外掛記錄的發行工作流程一致。',
                '不可變發行：發行必須是不可變的。不可變發行中的檔案在發布後無法替換。',
                '惡意軟體查詢：在已知惡意軟體資料庫 MalwareBazaar 中查詢 GitHub 公布的每個檔案的 SHA-256。已收錄的檔案也會定期重新查詢。',
                '與已收錄發行的差異：依規則檢查從已收錄發行到新發行的變更。符合規則的發行將等待管理員確認。',
                '開發實務審查：由儲存庫檔案即可判定的項目（例如 Action 的固定與建置設定）依規則判定。只有需要閱讀文字的項目（例如 README 中對外掛傳送資料的說明）才由 LLM 搭配本服務計算的事實進行判定。不會完整閱讀原始碼：本服務只在原始碼中尋找網路 API 的使用，並為一個項目讀取少量測試檔案。LLM 只會收到 README 的前 32,768 個字元，因此請在 README 的前半部分說明外掛傳送的資料。關閉安全功能的說明和執行下載內容的指令，會在 README、發行說明和儲存庫中的其他文件中檢查，包括上架後對發行說明的編輯。上架後，每天還會檢查一次預設分支的 README；如果出現新的此類說明，在管理員確認之前，該外掛的任何版本都不會上架。審查標準基於一位 OBS 外掛開發者公開發表的疑慮與建議。有嚴重問題的發行將等待管理員確認。',
                '授權：確認 GitHub 在發行標籤的提交中偵測到的授權，依照 SPDX License List 獲得 OSI 核准或 FSF 自由認定。此項判斷不使用 LLM。此條件也適用於在引入之前已收錄的發行。',
              ],
            },
            '審查標準在 GitHub 上公開：https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            '未通過檢查的發行不會顯示。在新發行通過檢查之前，先前收錄的發行將繼續收錄。',
            '如有檔案被判定為惡意軟體，將暫停該外掛的收錄。管理員也可能暫停某個發行。',
            '被暫停的發行會在公告頁面 {{ORIGIN}}/notices 上公布，並附上版本、每個檔案的 SHA-256 以及在本平台收錄的期間。外掛頁面也會顯示警告。',
          ],
        },
        {
          heading: '檢查的限制',
          paragraphs: [
            '惡意軟體查詢只能檢出 MalwareBazaar 中已知的威脅。新型或針對性的惡意軟體可能無法檢出，因此即使未檢出任何問題，也請謹慎使用。',
            'SHA-256 代表記錄時 GitHub 提供的檔案。請將下載檔案的 SHA-256 與此處顯示的值進行比對。',
            '授權檢查只看 GitHub 從 LICENSE 檔案偵測到的授權類型，不確認相依函式庫和隨附素材的授權是否與其相容。',
            '付費功能、付費外部服務和隨附素材的限制由作者申報，本平台不核實。審查只能在 README 寫明的範圍內發現與申報的不一致。',
          ],
        },
        {
          heading: '免責聲明',
          paragraphs: [
            '本服務按現狀提供，不作任何保證。安裝外掛的風險由使用者自行承擔。各外掛由其作者負責。',
            '授權和申報的顯示也不構成保證。授權是 GitHub 偵測的結果，申報由作者做出。請透過各外掛的授權全文和 README 自行確認使用條件。',
          ],
        },
      ],
    },
    report: {
      title: '檢舉',
      sections: [
        {
          heading: '公開檢舉',
          paragraphs: [
            '錯誤資訊或收錄政策相關問題，請在 GitHub 儲存庫的 Issues 中提交：https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            '外掛頁面上作者申報的錯誤，例如付費功能、付費外部服務、隨附素材的限制和贊助頁面，也請在這裡檢舉。',
          ],
        },
        {
          heading: '非公開檢舉',
          paragraphs: [
            '疑似惡意軟體或安全問題，請透過 GitHub 的 Private vulnerability reporting 非公開檢舉：https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            '檢舉由人工確認。僅憑檢舉不會暫停收錄。確認存在明確危險時將暫停收錄，即使儲存庫更新也會繼續暫停。',
          ],
        },
        { heading: '聯絡方式', paragraphs: ['其他詢問請寄至點擊下方按鈕顯示的開發者聯絡方式。', { contact: true }] },
      ],
    },
    terms: {
      title: '使用條款',
      sections: [
        {
          heading: '適用範圍',
          paragraphs: [
            '制定日期：2026 年 11 月 9 日',
            '本條款適用於所有使用配信プラグイン倉庫くん（以下稱本平台）網站與 MCP 端點的人，請在同意本條款後使用本平台。',
            '本條款以日文版為準，其他語言版本僅供參考。',
          ],
        },
        {
          heading: '本平台提供的內容',
          paragraphs: [
            '本平台從 GitHub 收集並收錄 OBS Studio 外掛的資訊，並引導使用者前往作者在 GitHub 上發布的檔案。',
            '本平台不保存檔案，也不保證外掛的安全性、品質與運作，請使用者自行確認後再使用。',
          ],
        },
        {
          heading: '提交外掛的作者須遵守的事項',
          paragraphs: [
            '提交外掛的作者請遵守以下事項。',
            {
              list: [
                '只提交自己擁有管理權限的儲存庫。',
                '不刊登不實資訊。',
                '不散布惡意軟體或會傷害使用者的程式。',
                '不侵害第三方的權利。',
              ],
            },
          ],
        },
        {
          heading: '禁止行為',
          paragraphs: [
            '使用者請勿進行以下行為。',
            {
              list: [
                '以大量提交或請求妨礙本平台的營運。',
                '進行未經授權的存取或利用漏洞。',
                '妨礙其他使用者或營運者。',
                '違反法令。',
              ],
            },
          ],
        },
        {
          heading: '收錄的暫停與刪除',
          paragraphs: ['營運者確認違反本條款或對使用者有危險時，可以不經事先通知暫停或刪除收錄。'],
        },
        {
          heading: '免責',
          paragraphs: [
            '對於因使用本平台或安裝外掛而產生的損害，除營運者故意或重大過失的情形外，營運者不負責任。',
            '營運者可能在不預先通知的情況下變更本平台的內容，或中斷、終止提供。',
          ],
        },
        {
          heading: '條款的變更',
          paragraphs: ['營運者會視需要變更本條款，並在本頁面公布變更後的條款及生效日期，請使用者定期查看本頁面。'],
        },
        {
          heading: '準據法與管轄',
          paragraphs: [
            '本條款以日本法律為準據法。',
            '與本條款或本平台有關的爭議，以管轄營運者住所地的地方法院為第一審專屬合意管轄法院。',
          ],
        },
        {
          heading: '聯絡方式',
          paragraphs: ['關於本條款的詢問請寄至點擊下方按鈕顯示的開發者聯絡方式。', { contact: true }],
        },
      ],
    },
    privacy: {
      title: '隱私政策',
      sections: [
        { heading: '隱私政策', paragraphs: ['本隱私政策以日文版為準，其他語言版本僅供參考。'] },
        {
          heading: '保存的資訊',
          paragraphs: [
            '為提交外掛而登入時，本服務會保存您的 GitHub 使用者 ID 與登入名稱，以及用於確認儲存庫權限的 GitHub 存取權杖與用於更新該權杖的重新整理權杖。權杖加密保存，僅用於確認您所提交儲存庫的權限。',
            '為防止濫用，本服務會將 IP 位址進行單向雜湊後短期保存。瀏覽目錄時，除記住語言選擇的 cookie 外不使用其他 cookie。',
            '透過「用 Google AI 搜尋」按鈕送出的文字不會保存在本服務中，而是傳給 Google 的 AI 模式，並適用 Google 的隱私權政策。',
          ],
        },
        {
          heading: '您可以做的事',
          paragraphs: [
            '您可以隨時在 GitHub 設定的 Applications 中撤銷存取權限。如需刪除資料，請依檢舉頁面的方法提交非公開檢舉。',
          ],
        },
        { heading: '聯絡方式', paragraphs: ['其他詢問請寄至點擊下方按鈕顯示的開發者聯絡方式。', { contact: true }] },
      ],
    },
  },
  ko: {
    about: {
      title: '配信プラグイン倉庫くん이란?',
      sections: [
        {
          heading: '이 서비스에 대하여',
          paragraphs: [
            '配信プラグイン倉庫くん(Plugin Soko-kun)은 OBS Studio용 서드파티 플러그인을 위한 독립적이고 개방된 레지스트리입니다. OBS Project 및 OBS Forums와 관계가 없는 비공식 서비스입니다.',
            '이 서비스는 배포 파일을 보관하지 않습니다. 공개된 GitHub 저장소의 정보를 기록하고, 작성자가 GitHub Releases에 공개한 파일로 안내합니다.',
            '이 플랫폼은 배포 파일을 보관하지 않으므로, 배포 파일은 GitHub에서 직접 다운로드해 주세요.',
            '플러그인 배포 파일은 GitHub의 공개 릴리스에서 무료로 받을 수 있습니다. 소스를 공개하지 않고 유료 배포 파일만 배포하는 플러그인은 게재하지 않습니다.',
            '플러그인 페이지의 라이선스와 OSI 승인 또는 FSF 자유 인정 여부는 이 플랫폼이 게재 중인 버전의 태그 시점에서 확인한 결과입니다. 유료 기능, 유료 외부 서비스, 동봉 소재의 제한, 후원 페이지는 작성자의 신고이며, 이 플랫폼은 신고 내용을 확인하지 않습니다.',
          ],
        },
        {
          heading: 'AI 에이전트에서 사용하기 (MCP)',
          paragraphs: [
            'MCP 클라이언트를 이 사이트의 /mcp에 연결합니다. Claude Code에서는 다음을 실행합니다:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'Codex에서는 다음을 실행합니다:',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            '검색과 상세 조회는 GitHub 로그인 없이 사용할 수 있습니다. 저장소를 등록할 때는 MCP 클라이언트에서 GitHub로 로그인합니다(Claude Code에서는 /mcp, Codex에서는 codex mcp login plugin-soko-kun 실행). 이 플랫폼 자체가 GitHub 저장소에 대한 쓰기 권한을 얻는 일은 없습니다.',
            '예: "Windows에서 동작하는 피치 시프트 플러그인을 찾아 줘", "이 GitHub 저장소의 OBS 플러그인을 등록해 줘", "내 플러그인의 새 릴리스가 게재되었는지 확인해 줘"',
            'search_plugins는 excludePaid와 excludeRestrictedAssets 인수를 받습니다. excludePaid를 true로 하면 유료 기능이나 유료 외부 서비스를 신고한 플러그인을 제외하고, excludeRestrictedAssets를 true로 하면 동봉 소재의 제한을 신고한 플러그인을 제외합니다. 두 인수 모두 신고가 없는 플러그인은 제외하지 않으므로, 결과에 유료 기능이나 소재의 제한이 있는 플러그인이 남을 수 있습니다.',
          ],
        },
        {
          heading: '개발 후원',
          paragraphs: [
            '配信プラグイン倉庫くん은 무료로 사용할 수 있습니다. 운영비와 개발을 후원하고 싶다면 GitHub Sponsors에서 개발자를 후원할 수 있습니다: https://github.com/sponsors/AllegroMoltoV',
            '후원은 선택 사항입니다. 후원 여부는 플러그인의 게재와 검사에 영향을 주지 않습니다.',
          ],
        },
      ],
    },
    policy: {
      title: '게재 정책',
      sections: [
        {
          heading: '게재 정책',
          paragraphs: [
            '이 플랫폼은 GitHub 저장소의 관리자인 작성자가 등록하고 다음 조건을 모두 충족한 플러그인을 게재합니다.',
            {
              list: [
                '저장소가 GitHub에 공개되어 있고, 보관(archive)되어 있지 않을 것.',
                '코드의 라이선스가 버전의 태그 시점에 OSI 승인 또는 FSF 자유 인정을 받았을 것. 이 플랫폼은 GitHub가 태그의 커밋에서 감지한 라이선스로 판정합니다. OBS Studio 플러그인은 libobs와 링크되므로 GPL-2.0-or-later 또는 이와 호환되는 라이선스를 선택해 주세요.',
                '저장소 최상위의 CMakeLists.txt가 find_package(libobs) 등으로 libobs를 참조하고, C 또는 C++ 소스가 있을 것.',
                'GitHub의 최신 릴리스에 플러그인 배포 파일이 첨부되어 있을 것. GitHub는 릴리스에 올린 파일에 SHA-256을 기록하며, 이 플랫폼은 그 값으로 검사합니다.',
                '최신 릴리스가 불변 릴리스(immutable release)일 것. 공개하기 전에 저장소 설정에서 불변 릴리스를 켜 주세요.',
                '릴리스의 모든 배포 파일에 build provenance 증명이 있을 것. 릴리스 워크플로에서 actions/attest-build-provenance로 증명을 만들어 주세요.',
                '배포 파일에 exe나 msi 설치 프로그램이 없을 것. Windows용 배포 파일은 zip으로 배포해 주세요.',
                '릴리스가 자동 검사를 통과할 것. 검사 내용은 보안과 면책 페이지에 적혀 있습니다.',
              ],
            },
            '이 플랫폼은 GitHub의 공개 릴리스에서 무료로 받을 수 있는 배포 파일만 게재합니다. 같은 배포 파일을 GitHub에서 무료로 공개하면서 외부에서 판매하거나 기부를 받는 플러그인과, 작성자에게 지불하면 일부 기능이 해제되는 플러그인은 게재할 수 있습니다.',
            '소스를 공개하지 않고 유료 배포 파일만 배포하는 플러그인은 게재 대상이 아닙니다. 구매 전에 이 플랫폼이 내용을 검사할 수 없기 때문입니다.',
            '개발에 AI를 사용했는지 여부는 게재에 영향을 주지 않습니다. 모든 플러그인에 같은 조건을 적용하며, AI 사용의 신고도 요구하지 않습니다.',
            '이 플랫폼은 게재를 통해 안전성이나 품질을 인증하지 않으므로, 직접 확인한 뒤에 이용해 주세요.',
          ],
        },
      ],
    },
    submit: {
      title: '플러그인 등록하기',
      sections: [
        {
          heading: '이미 플러그인을 개발했다면',
          paragraphs: [
            'AI를 연결하고 저장소 관리자 계정으로 GitHub에 로그인하세요. 연결만으로는 등록되지 않습니다. 등록하려면 AI에 저장소 URL을 보내 등록을 요청하세요. 개발 스킬은 선택 사항입니다. 연결 방법 {{ORIGIN}}/about?lang=ko#mcp',
          ],
        },
        {
          heading: 'Claude Code로 플러그인 만들기',
          paragraphs: [
            'OBS Forums의 리소스 정책(2026년 7월 29일 갱신)은 전부 또는 대부분을 AI 코딩 도구로 작성한 리소스를 게재하지 않습니다: https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ 이 플랫폼은 AI 사용 여부와 관계없이 같은 조건으로 게재하므로, Claude Code로 만든 플러그인도 게재할 수 있습니다.',
            '영상: Claude Code와 이 플랫폼으로 OBS Studio 플러그인을 만들고, 테스트하고, 공개하는 흐름: https://youtu.be/fHonQmddp7A 글(영어): https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            'Claude Code로 플러그인을 만든다면, OBS Studio 플러그인을 개발하고 공개하기까지의 과정을 다루는 스킬을 설치할 수 있습니다.',
            '터미널에서 다음을 실행해 설치해 주세요:',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            '스킬은 이 플랫폼의 게재 조건과 심사 기준을 따릅니다: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: '등록할 수 있는 플러그인',
          paragraphs: [
            '이 플랫폼은 GitHub 저장소의 관리자인 작성자가 등록한 OBS Studio 플러그인을 게재합니다. 등록하기 전에 저장소가 다음 조건을 모두 충족하는지 확인해 주세요.',
            {
              list: [
                '저장소가 GitHub에 공개되어 있고, 보관(archive)되어 있지 않을 것.',
                '코드의 라이선스가 버전의 태그 시점에 OSI 승인 또는 FSF 자유 인정을 받았을 것. 이 플랫폼은 GitHub가 태그의 커밋에서 감지한 라이선스로 판정합니다. OBS Studio 플러그인은 libobs와 링크되므로 GPL-2.0-or-later 또는 이와 호환되는 라이선스를 선택해 주세요.',
                '저장소 최상위의 CMakeLists.txt가 find_package(libobs) 등으로 libobs를 참조하고, C 또는 C++ 소스가 있을 것.',
                'GitHub의 최신 릴리스에 플러그인 배포 파일이 첨부되어 있을 것. GitHub는 릴리스에 올린 파일에 SHA-256을 기록하며, 이 플랫폼은 그 값으로 검사합니다.',
                '최신 릴리스가 불변 릴리스(immutable release)일 것. 공개하기 전에 저장소 설정에서 불변 릴리스를 켜 주세요.',
                '릴리스의 모든 배포 파일에 build provenance 증명이 있을 것. 릴리스 워크플로에서 actions/attest-build-provenance로 증명을 만들어 주세요.',
                '배포 파일에 exe나 msi 설치 프로그램이 없을 것. Windows용 배포 파일은 zip으로 배포해 주세요.',
              ],
            },
            '유료 판매와 후원은 다음과 같이 다룹니다.',
            {
              list: [
                '외부 판매와 기부: 같은 배포 파일을 GitHub에서 무료로 공개하면 외부 스토어에서 판매하거나 기부를 받을 수 있습니다. 후원이나 구매 페이지는 .soko-kun/config.json의 supportUrl에 적어 주세요.',
                '일부 기능의 유료 해제: 작성자에게 지불하면 해제되는 기능이 있는 플러그인도 .soko-kun/config.json의 paidFeatures로 신고하면 게재할 수 있습니다.',
                '소스를 공개하지 않는 유료 배포: 소스를 공개하지 않고 유료 배포 파일만 배포하는 플러그인은 대상이 아닙니다. 구매 전에 내용을 검사할 수 없기 때문입니다.',
              ],
            },
            '외부 링크는 첫 릴리스부터 적어 주세요. 게재 후의 릴리스에서 supportUrl이나, README의 구매처, 후원처, 소재 라이선스 페이지로 가는 링크를 추가하면 그 릴리스는 관리자의 확인을 기다립니다. 그동안에는 이전에 게재한 릴리스를 계속 게재합니다.',
          ],
        },
        {
          heading: '공개 전 확인',
          paragraphs: [
            'AI에 저장소 URL을 보내 “등록하지 말고 확인만 해 줘”라고 요청하세요. submit_plugin 확인 모드는 24시간에 5회까지 사용할 수 있습니다. 릴리스 조건은 GitHub Latest를 기준으로 하며 Latest가 없으면 일부 조건은 미판정입니다. 리뷰 대상은 기본 브랜치의 최신 커밋이며 초안 ZIP은 검사하지 않습니다.',
            '필수 사항: 변경 불가능한 릴리스를 활성화하고 빌드 출처 증명이 있는 모든 파일을 초안에 첨부하세요. 공개 후 파일을 추가할 수 없습니다. Windows는 ZIP을 사용하고 exe나 msi 설치 파일은 첨부하지 마세요. {{ORIGIN}}/policy?lang=ko',
            '권장 사항: ZIP을 풀어 파일을 확인하고 별도의 OBS에서 테스트하세요. 새 파일 검사와 네트워크 API 검사는 공개 후에 진행합니다. 미검사만으로 README를 수정할 필요는 없습니다. 실제로 보내는 데이터와 목적지를 명시하세요.',
            '보안 기능을 끄게 하는 안내와 내려받은 것을 실행하게 하는 명령을 찾는 규칙은 그렇게 하지 말라고 안내하는 문장에도 해당합니다.',
          ],
        },
        {
          heading: '등록 절차',
          paragraphs: [
            'MCP 클라이언트를 엔드포인트({{ORIGIN}}/mcp)에 연결해 주세요. Claude Code에서는 다음을 실행해 주세요:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'MCP 클라이언트에서 GitHub 계정으로 로그인해 주세요. Claude Code에서는 /mcp를 실행하고 plugin-soko-kun을 선택해 주세요. Codex에서는 codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp로 연결한 뒤 codex mcp login plugin-soko-kun로 로그인해 주세요. 이 플랫폼 자체가 GitHub 저장소에 대한 쓰기 권한을 얻는 일은 없습니다.',
            'AI 에이전트에게 등록을 부탁해 주세요. 예: "https://github.com/<owner>/<repository>의 OBS 플러그인을 등록해 줘". 오디오 필터나 도크처럼 카테고리도 전할 수 있습니다.',
          ],
        },
        {
          heading: '등록한 뒤의 흐름',
          paragraphs: [
            '이 플랫폼은 플러그인을 검사 대기로 등록합니다. 릴리스가 검사를 통과하기 전까지 플러그인은 검색과 플러그인 페이지에 나타나지 않습니다.',
            '검사는 15분마다 진행되며, 보통 몇 시간 안에 끝납니다.',
            '공개 후 15분 이상 지나면 AI에 list_my_plugins로 해당 태그 확인을 요청하세요. 플러그인이 없으면 URL, 로그인, 관리 권한을 확인하세요. 태그만 없으면 GitHub 공개 상태와 Latest를 확인하세요. 초안과 사전 릴리스를 제외한 Latest만 자동으로 가져옵니다. 다시 등록하지 마세요.',
            '시간은 예상치입니다. 안내된 시각에 다시 확인하고 시각이 없으면 나중에 재확인하세요. Latest가 계속 보이지 않으면 URL, 태그, 공개 시각, 마지막 확인 시각과 알고 있는 현재 게재 버전을 알려 주세요. 개발자 연락처 {{ORIGIN}}/contact?lang=ko',
            '관리자의 확인을 기다리는 릴리스도 있습니다. 그런 릴리스의 변경 의도를 설명하려면 이 플랫폼 저장소의 Issue에 적어 주세요: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: '등록이 거부되었을 때',
          paragraphs: [
            'AI 에이전트가 이유 코드와 고치는 방법을 표시하므로, 원인을 고친 뒤 다시 등록해 주세요.',
            {
              list: [
                'not_admin: 저장소의 관리 권한이 없습니다. 저장소 관리자에게 등록을 부탁해 주세요.',
                'private_repository, archived_repository: 저장소를 공개하거나 보관을 해제해 주세요.',
                'no_license: 최신 릴리스 태그의 커밋에서 GitHub가 라이선스 파일을 찾지 못했습니다. OSI 승인 또는 FSF 자유 인정을 받은 라이선스의 LICENSE 파일을 저장소 최상위에 두고 새 릴리스를 공개해 주세요. OBS Studio 플러그인은 libobs와 링크되므로 GPL-2.0-or-later 또는 이와 호환되는 라이선스를 사용해 주세요.',
                'license_unrecognized: GitHub가 라이선스 파일을 식별하지 못했습니다. LICENSE에는 라이선스의 표준 본문만 두고, 저작권 표시, 제3자 고지, 소재의 라이선스는 NOTICE나 README로 옮긴 뒤 새 릴리스를 공개해 주세요.',
                'license_not_open: 라이선스가 OSI 승인도 FSF 자유 인정도 받지 않았습니다. 이 플랫폼은 이러한 라이선스의 플러그인만 게재합니다. 라이선스를 바꾼 뒤 새 릴리스를 공개해 주세요.',
                'not_obs_plugin: 최상위 CMakeLists.txt에서 libobs를 참조해 주세요.',
                'no_release, no_verifiable_asset: GitHub Latest와 첨부 파일을 확인하세요.',
                'duplicate: 저장소가 이미 등록되어 있습니다. 검색에서 플러그인 페이지를 열어 주세요.',
                'name_reserved: 게재 중인 플러그인이 이름을 바꾸기 전에 이 저장소 이름을 사용했습니다. 게재 중인 플러그인이 사용한 적 없는 이름으로 저장소 이름을 바꾼 뒤 다시 등록해 주세요.',
                'rate_limited: 등록은 24시간에 10번까지입니다. 시간을 두고 다시 등록해 주세요.',
                'invalid_url: 저장소 URL을 https://github.com/<owner>/<repository> 형식으로 지정해 주세요.',
                'not_found: 저장소를 찾을 수 없습니다. URL과 저장소가 공개되어 있는지 확인해 주세요.',
                'unsupported_tag: 릴리스 태그는 영문자, 숫자, ".", "-", "_"만 사용해 100자 이내로 해 주세요.',
                'github_unavailable: GitHub가 정상적으로 응답하지 않았습니다. 시간을 두고 다시 등록해 주세요.',
                'not_immutable: 저장소 설정에서 불변 릴리스를 켠 뒤 새 릴리스를 공개해 주세요.',
                'installer_not_allowed: exe와 msi 파일을 빼 주세요. Windows용은 zip으로 배포하고 새 릴리스를 공개해 주세요.',
                'no_attestation: 릴리스 워크플로에 actions/attest-build-provenance를 추가해 모든 배포 파일에 증명을 붙인 뒤 새 릴리스를 공개해 주세요.',
              ],
            },
          ],
        },
        {
          heading: '로고와 설명 이미지',
          paragraphs: [
            '작성자는 로고와 설명 이미지를 한 장씩 게재할 수 있습니다. 저장소의 .soko-kun 폴더에 이미지를 넣어 주세요.',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                '로고: 파일 이름을 logo로 해 주세요. 크기는 256 KB 이내, 가로와 세로는 1,024 px 이내로 해 주세요.',
                '설명 이미지: 파일 이름을 image로 해 주세요. 크기는 1.5 MB 이내, 가로와 세로는 4,096 px 이내로 해 주세요. GIF는 애니메이션으로 재생됩니다.',
              ],
            },
            '이 플랫폼은 스크립트를 포함할 수 있는 SVG를 받지 않으므로, 확장자는 png, jpg, jpeg, gif, webp 중 하나로 해 주세요.',
            '이미지를 변경한 후 새 릴리스를 공개해 주세요. 해당 릴리스가 등록되면 이미지가 동기화됩니다.',
            '이 플랫폼은 조건에 맞지 않는 이미지를 게재하지 않으므로, 이미지가 표시되지 않으면 조건을 확인해 주세요.',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            '작성자는 .soko-kun/config.json에서 표시 이름과 지원 OS를 선언하고, 유료 기능, 유료 외부 서비스, 동봉 소재의 제한, 후원 페이지를 신고할 수 있습니다. 이미지와 같은 .soko-kun 폴더에 파일을 넣어 주세요.',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name: 표시 이름입니다. 1~60자로 적어 주세요. 적지 않으면 저장소 이름을 표시합니다.',
                'os: windows, macos, linux를 배열로 적습니다. 적으면 이 플랫폼은 선언한 OS의 배포 파일과 파일 이름에서 OS를 추정할 수 없는 배포 파일을 게재하고, 다른 OS로 추정한 배포 파일은 게재하지 않습니다. 적지 않으면 배포 파일 이름에서 OS를 추정합니다.',
                'paidFeatures: 작성자에게 지불하면 해제되는 기능이 있으면 true, 없으면 false로 적습니다.',
                'paidServices: 이용자가 따로 계약해야 하는 유료 서비스의 이름을 배열로 적습니다. 이용자가 자신의 유료 API 키를 준비해야 하는 서비스도 적어 주세요. 1개에 60자 이내, 5개까지입니다. 없으면 []로 적습니다.',
                'restrictedAssets: 모델, 소리, 글꼴, 이미지 같은 동봉 소재에 상업적 이용 금지 등의 제한이 있으면 true, 없으면 false로 적습니다. 소재마다 출처와 라이선스를 README나 NOTICE 파일에 적어 주세요.',
                'supportUrl: 작성자의 후원이나 구매 페이지의 https URL입니다. booth.pm, gumroad.com, itch.io, patreon.com, ko-fi.com과 그 하위 도메인, 그리고 https://github.com/sponsors/<계정>만 받습니다.',
              ],
            },
            '모든 항목은 선택 사항입니다. 네 가지 신고가 없으면 플러그인 페이지와 MCP 응답에 작성자의 신고가 없음을 표시합니다.',
            '신고는 작성자가 하는 것이며, 이 플랫폼은 그 내용을 확인하지 않습니다. 이용약관의 "등록하는 작성자가 지켜야 할 것" 중 "허위 정보를 게재하지 않을 것"은 신고에도 적용됩니다. 리뷰는 README의 내용과 신고가 어긋나는 부분을 권장 항목으로 지적합니다.',
            '이 플랫폼은 새 릴리스 태그 시점의 파일을 읽으므로, 파일을 바꾼 뒤에는 새 릴리스를 공개해 주세요.',
            '파일이 올바른 JSON이 아니거나, name이나 os가 조건에 맞지 않거나, 선언한 OS의 배포 파일이 없는 릴리스는 게재하지 않습니다. 네 가지 신고의 값이 잘못되었으면 그 항목을 신고 없음으로 다루며 게재는 멈추지 않습니다. 잘못된 값은 list_my_plugins와 submit_plugin 확인 모드의 notices로 알립니다.',
            'supportUrl은 첫 릴리스부터 적어 주세요. 이후의 릴리스에서 supportUrl을 추가하면 그 릴리스는 관리자의 확인을 기다립니다.',
            '게재 중인 릴리스에 신고가 하나도 없으면 list_my_plugins가 notices에 declarations_missing을 반환합니다. 게재는 멈추지 않습니다.',
          ],
        },
        {
          heading: '업데이트와 게재 철회',
          paragraphs: [
            '게재 내용을 업데이트하려면 GitHub에서 새 릴리스를 공개해 주세요. 이 플랫폼은 새 릴리스를 자동으로 가져와 검사를 통과하면 게재합니다. 저장소 설명에서 개요도 업데이트합니다.',
            '새 릴리스가 게재되지 않으면 AI 에이전트에게 list_my_plugins로 이유를 확인하게 해 주세요. 에이전트는 이유와 고치는 방법을 보여 줍니다.',
            '게재를 철회하려면 저장소를 비공개로 하거나 삭제해 주세요. 신고 페이지의 방법으로 철회를 요청할 수도 있습니다.',
          ],
        },
        {
          heading: '릴리스 보호하기',
          paragraphs: [
            '릴리스 태그는 기본 브랜치의 커밋에 붙여 주세요. 기본 브랜치에 없는 커밋을 가리키는 태그의 릴리스는 관리자의 확인을 기다립니다.',
            '아래 설정은 게재에 필수인 조건이 아닌 권장 사항입니다.',
            '기본 브랜치 룰셋에서 풀 리퀘스트(PR)를 필수로 지정하고 강제 푸시와 삭제를 차단하세요. 혼자 개발할 때는 필수 승인 수를 0으로 설정하고 우회 권한을 부여하지 않아도 자신의 PR을 병합할 수 있습니다. 공동 개발 시에는 승인을 요구하세요. 심사에서는 조직 규칙과 브랜치 이름으로 지정한 규칙을 포함해 적용되는 룰셋을 종합합니다. 승인 수와 기존 브랜치 보호 규칙은 제외합니다. 다른 사람이 내 계정으로 PR을 병합할 수도 있으므로 의심스러운 릴리스는 관리자가 확인합니다.',
            '취약점 알림과 수정 PR을 받으려면 Dependency graph, Dependabot alerts, Dependabot security updates를 켜세요. 긴급성을 개별적으로 판단하려면 Grouped security updates를 끄고 YAML에서도 보안 업데이트를 그룹화하지 마세요. 변경 사항과 CI 결과를 검토한 후 직접 병합하세요.',
            'Dependabot version updates로 일반 업데이트를 매주 하나의 PR로 묶어 검토 부담을 줄이세요. 다음 .github/dependabot.yml 예시는 GitHub Actions의 일반 업데이트에 대해 열린 PR을 하나로 제한합니다.',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: '저장소 이름 변경과 이전',
          paragraphs: [
            '이 플랫폼은 GitHub의 저장소 ID로 저장소를 추적하므로, 저장소 이름을 바꿔도 따로 할 일은 없습니다. 게재는 15분 안에 새 이름으로 옮겨지고, 이전 이름으로 된 링크는 새 이름으로 전송됩니다.',
            '이전 이름으로 다른 저장소를 만들지 마세요. 이전 이름은 이 플랫폼이 이름을 바꾼 플러그인을 위해 남겨 두며, 그 이름으로는 다른 저장소를 등록하지 않습니다.',
            '저장소를 다른 계정이나 조직으로 이전하면, 게재 중인 릴리스는 그대로 게재하고 다음 릴리스는 관리자가 확인한 뒤 게재합니다.',
            '표시 이름을 바꾸려면 .soko-kun/config.json의 name을 바꾸고 새 릴리스를 공개해 주세요.',
          ],
        },
      ],
    },
    security: {
      title: '보안과 면책',
      sections: [
        {
          heading: '자동 검사',
          paragraphs: [
            '이 플랫폼은 새 릴리스를 게재하기 전에 검사합니다. 검사를 통과한 릴리스만 게재합니다.',
            {
              list: [
                '증명 대조: 모든 배포 파일에 build provenance 증명이 있어야 합니다. GitHub Actions 워크플로가 증명의 서명을 검증합니다. 또한 증명이 저장소, 릴리스 태그, 태그의 커밋, 플러그인에 기록된 릴리스 워크플로와 일치하는지 확인합니다.',
                '불변 릴리스: 릴리스가 불변이어야 합니다. 불변 릴리스의 파일은 공개한 뒤에 바꿀 수 없습니다.',
                '악성 코드 조회: GitHub가 공개하는 각 파일의 SHA-256을 알려진 악성 코드 데이터베이스인 MalwareBazaar에서 조회합니다. 게재 중인 파일도 정기적으로 다시 조회합니다.',
                '게재 중인 릴리스와의 차이: 게재 중인 릴리스에서 새 릴리스까지의 변경을 규칙으로 검사합니다. 규칙에 해당하는 릴리스는 관리자의 확인을 기다립니다.',
                '개발 실천 리뷰: 액션 고정이나 빌드 설정처럼 저장소 파일로 결정되는 항목은 규칙으로 판정합니다. README에서 플러그인이 보내는 데이터를 설명하는 부분처럼 글을 읽어야 하는 항목만 이 서비스가 계산한 사실과 함께 LLM이 판정합니다. 소스 코드 전체를 읽지는 않습니다. 소스에서 네트워크 API 사용을 찾고, 한 항목을 위해 테스트 파일 몇 개를 읽습니다. LLM에는 README의 앞 32,768자만 전달되므로, 플러그인이 보내는 데이터에 대한 설명은 README 앞부분에 적어 주세요. 보안 기능을 끄게 하는 안내와 내려받은 것을 실행하게 하는 명령은 README, 릴리스 노트, 저장소의 다른 문서에서 검사하며, 게재 후 릴리스 노트를 수정한 내용도 검사합니다. 게재 후에도 기본 브랜치의 README를 하루에 한 번 검사하며, 새로운 안내가 추가되면 관리자가 확인할 때까지 플러그인의 어떤 버전도 게재하지 않습니다. 기준은 한 OBS 플러그인 개발자가 공개한 우려와 권장 사항을 바탕으로 합니다. 중대한 지적이 있는 릴리스는 관리자의 확인을 기다립니다.',
                '라이선스: 릴리스 태그의 커밋 시점에 GitHub가 감지한 라이선스가 SPDX License List에서 OSI 승인 또는 FSF 자유 인정을 받았는지 확인합니다. 이 판정에는 LLM을 사용하지 않습니다. 이 조건은 도입 전에 게재한 릴리스에도 적용합니다.',
              ],
            },
            '리뷰 기준은 GitHub에 공개되어 있습니다: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            '검사를 통과하지 않은 릴리스는 표시하지 않습니다. 새 릴리스가 검사를 통과할 때까지는 이전에 게재한 릴리스를 계속 게재합니다.',
            '악성코드로 판정된 파일이 있으면 플러그인의 게재를 중지합니다. 관리자가 릴리스를 중지할 수도 있습니다.',
            '중지한 릴리스는 공지 페이지({{ORIGIN}}/notices)에서 버전, 각 파일의 SHA-256, 이 플랫폼에 게재했던 기간과 함께 알립니다. 플러그인 페이지에도 경고를 표시합니다.',
          ],
        },
        {
          heading: '검사의 한계',
          paragraphs: [
            '악성 코드 조회는 MalwareBazaar에 이미 알려진 위협만 검출할 수 있습니다. 새로운 악성코드나 표적형 악성코드는 검출하지 못할 수 있으므로, 아무것도 검출되지 않아도 주의해서 이용해 주세요.',
            'SHA-256은 기록 시점에 GitHub가 배포하던 파일을 나타냅니다. 다운로드한 파일의 SHA-256을 여기 표시된 값과 비교해 주세요.',
            '라이선스 판정은 GitHub가 LICENSE 파일에서 감지한 종류만 봅니다. 의존 라이브러리와 동봉 소재의 라이선스와의 호환성은 확인하지 않습니다.',
            '유료 기능, 유료 외부 서비스, 동봉 소재의 제한은 작성자의 신고이며, 이 플랫폼은 확인하지 않습니다. 리뷰는 README에 적힌 범위 안에서만 신고와의 불일치를 찾을 수 있습니다.',
          ],
        },
        {
          heading: '면책',
          paragraphs: [
            '이 서비스는 있는 그대로 제공되며 어떠한 보증도 하지 않습니다. 플러그인 설치는 이용자 본인의 책임입니다. 각 플러그인의 책임은 그 작성자에게 있습니다.',
            '라이선스와 신고의 표시도 보증이 아닙니다. 라이선스는 GitHub가 감지한 결과이고, 신고는 작성자가 한 것입니다. 이용 조건은 각 플러그인의 라이선스 본문과 README에서 확인해 주세요.',
          ],
        },
      ],
    },
    report: {
      title: '신고',
      sections: [
        {
          heading: '공개 신고',
          paragraphs: [
            '잘못된 정보나 게재 정책에 관한 문제는 GitHub 저장소의 Issues로 접수합니다: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            '플러그인 페이지에 있는 작성자 신고의 오류도 여기에 신고해 주세요. 유료 기능, 유료 외부 서비스, 동봉 소재의 제한, 후원 페이지의 신고가 대상입니다.',
          ],
        },
        {
          heading: '비공개 신고',
          paragraphs: [
            '악성코드 의심이나 보안 문제는 GitHub의 Private vulnerability reporting으로 비공개 신고해 주세요: https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            '신고는 사람이 확인합니다. 신고만으로 게재를 중지하지는 않습니다. 명확한 위험이 확인되면 게재를 중지하며, 저장소가 갱신되어도 중지를 유지합니다.',
          ],
        },
        {
          heading: '연락처',
          paragraphs: ['그 밖의 문의는 아래 버튼으로 표시되는 개발자 연락처로 보내 주세요.', { contact: true }],
        },
      ],
    },
    terms: {
      title: '이용약관',
      sections: [
        {
          heading: '적용',
          paragraphs: [
            '제정일: 2026년 11월 9일',
            '이 약관은 配信プラグイン倉庫くん(이하 이 플랫폼)의 웹사이트와 MCP 엔드포인트를 이용하는 모든 사람에게 적용되므로, 이용자는 이 약관에 동의한 뒤 이용해 주세요.',
            '이 약관은 일본어판을 정본으로 하며, 다른 언어판은 참고용 번역입니다.',
          ],
        },
        {
          heading: '이 플랫폼이 제공하는 것',
          paragraphs: [
            '이 플랫폼은 OBS Studio용 플러그인의 정보를 GitHub에서 모아 게재하고, 작성자가 GitHub에 공개한 배포 파일로 안내합니다.',
            '이 플랫폼은 배포 파일을 보관하지 않으며 플러그인의 안전성, 품질, 동작을 보장하지 않으므로, 이용자는 각자의 책임으로 확인한 뒤 이용해 주세요.',
          ],
        },
        {
          heading: '등록하는 작성자가 지켜야 할 것',
          paragraphs: [
            '플러그인을 등록하는 작성자는 다음을 지켜 주세요.',
            {
              list: [
                '자신이 관리 권한을 가진 저장소만 등록할 것.',
                '허위 정보를 게재하지 않을 것.',
                '악성코드나 이용자에게 해를 끼치는 프로그램을 배포하지 않을 것.',
                '제3자의 권리를 침해하지 않을 것.',
              ],
            },
          ],
        },
        {
          heading: '금지 행위',
          paragraphs: [
            '이용자는 다음 행위를 하지 말아 주세요.',
            {
              list: [
                '대량의 등록이나 요청으로 이 플랫폼의 운영을 방해하는 것.',
                '부정 접근이나 취약점을 악용하는 것.',
                '다른 이용자나 운영자를 방해하는 것.',
                '법령을 위반하는 것.',
              ],
            },
          ],
        },
        {
          heading: '게재의 중지와 삭제',
          paragraphs: [
            '운영자는 이 약관의 위반이나 이용자에 대한 위험을 확인한 경우, 사전 통지 없이 게재를 중지하거나 삭제할 수 있습니다.',
          ],
        },
        {
          heading: '면책',
          paragraphs: [
            '운영자는 이 플랫폼의 이용이나 플러그인의 설치로 발생한 손해에 대해, 운영자의 고의 또는 중대한 과실에 의한 경우를 제외하고 책임을 지지 않습니다.',
            '운영자는 예고 없이 이 플랫폼의 내용을 변경하거나 제공을 중단 또는 종료할 수 있습니다.',
          ],
        },
        {
          heading: '약관의 변경',
          paragraphs: [
            '운영자는 필요에 따라 이 약관을 변경하고, 변경 후의 약관과 효력 발생일을 이 페이지에 게재하므로, 이용자는 정기적으로 이 페이지를 확인해 주세요.',
          ],
        },
        {
          heading: '준거법과 관할',
          paragraphs: [
            '이 약관은 일본법에 준거합니다.',
            '이 약관이나 이 플랫폼에 관한 분쟁은 운영자의 주소지를 관할하는 지방법원을 제1심의 전속적 합의 관할 법원으로 합니다.',
          ],
        },
        {
          heading: '연락처',
          paragraphs: ['이 약관에 관한 문의는 아래 버튼으로 표시되는 개발자 연락처로 보내 주세요.', { contact: true }],
        },
      ],
    },
    privacy: {
      title: '개인정보처리방침',
      sections: [
        {
          heading: '개인정보처리방침',
          paragraphs: ['이 개인정보처리방침은 일본어판을 정본으로 하며, 다른 언어판은 참고용 번역입니다.'],
        },
        {
          heading: '저장하는 정보',
          paragraphs: [
            '플러그인 등록을 위해 로그인하면 GitHub 사용자 ID와 로그인 이름, 저장소 권한 확인에 쓰는 GitHub 액세스 토큰과 그 갱신에 쓰는 리프레시 토큰을 저장합니다. 토큰은 암호화하여 저장하며, 등록한 저장소의 권한 확인에만 사용합니다.',
            '남용을 막기 위해 IP 주소를 단방향 해시로 바꾸어 짧은 기간 저장합니다. 카탈로그 열람에서는 선택한 언어를 기억하는 쿠키 외에는 사용하지 않습니다.',
            '“Google AI로 검색” 버튼으로 보낸 글은 이 서비스에 저장하지 않고 Google AI 모드로 전달하며, Google 개인정보처리방침이 적용됩니다.',
          ],
        },
        {
          heading: '이용자가 할 수 있는 일',
          paragraphs: [
            'GitHub 설정의 Applications에서 언제든지 접근을 취소할 수 있습니다. 데이터 삭제를 원하시면 신고 페이지의 방법으로 비공개 신고를 보내 주세요.',
          ],
        },
        {
          heading: '연락처',
          paragraphs: ['그 밖의 문의는 아래 버튼으로 표시되는 개발자 연락처로 보내 주세요.', { contact: true }],
        },
      ],
    },
  },
  'pt-BR': {
    about: {
      title: 'O que é o Plugin Soko-kun?',
      sections: [
        {
          heading: 'O que é este serviço',
          paragraphs: [
            'Plugin Soko-kun é um registro independente e aberto de plugins de terceiros para o OBS Studio. É um serviço não oficial, sem vínculo com o OBS Project ou o OBS Forums.',
            'O registro não hospeda arquivos. Ele registra informações de repositórios públicos do GitHub e aponta para os arquivos que os autores publicam no GitHub Releases.',
            'Esta plataforma não hospeda arquivos; por isso, baixe os arquivos diretamente do GitHub.',
            'Os arquivos dos plugins podem ser baixados gratuitamente das versões públicas do GitHub. Plugins distribuídos apenas como arquivos pagos, sem código-fonte público, não são listados.',
            'A licença na página de um plugin, e se ela é aprovada pela OSI ou certificada como livre pela FSF, é o que esta plataforma verificou na tag da versão listada. Recursos pagos, serviços externos pagos, restrições dos materiais incluídos e a página de apoio são declarados pelo autor. Esta plataforma não verifica as declarações.',
          ],
        },
        {
          heading: 'Uso com agentes de IA (MCP)',
          paragraphs: [
            'Conecte um cliente MCP ao endereço /mcp deste site. No Claude Code, execute:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'No Codex, execute:',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            'Buscar e ver detalhes funciona sem login no GitHub. Para enviar um repositório, entre com o GitHub pelo cliente MCP (no Claude Code, execute /mcp; no Codex, execute codex mcp login plugin-soko-kun). Esta plataforma em si nunca recebe acesso de escrita aos seus repositórios do GitHub.',
            'Exemplos: "Encontre um plugin de pitch shift que funcione no Windows", "Registre o plugin do OBS deste repositório do GitHub", "Verifique se a nova versão do meu plugin está listada".',
            'search_plugins aceita excludePaid e excludeRestrictedAssets. Com excludePaid igual a true, ele deixa de fora os plugins que declaram recursos pagos ou serviços externos pagos. Com excludeRestrictedAssets igual a true, deixa de fora os plugins que declaram restrições nos materiais incluídos. Nenhum dos dois deixa de fora plugins sem declarações, então os resultados ainda podem incluir plugins com recursos pagos ou materiais restritos.',
          ],
        },
        {
          heading: 'Apoiar o desenvolvimento',
          paragraphs: [
            'O Plugin Soko-kun é gratuito. Se quiser ajudar com os custos de operação e o desenvolvimento, você pode patrocinar o desenvolvedor no GitHub Sponsors: https://github.com/sponsors/AllegroMoltoV',
            'O patrocínio é opcional e não afeta a listagem nem a verificação dos plugins.',
          ],
        },
      ],
    },
    policy: {
      title: 'Política de listagem',
      sections: [
        {
          heading: 'Política de listagem',
          paragraphs: [
            'Esta plataforma lista plugins enviados pelo autor que administra o repositório no GitHub e que cumprem todas as condições abaixo.',
            {
              list: [
                'O repositório é público no GitHub e não está arquivado.',
                'A licença do código, na tag da versão, é aprovada pela OSI ou certificada como livre pela FSF. Esta plataforma usa a licença que o GitHub detecta no commit da tag. Plugins do OBS Studio se vinculam à libobs; por isso, escolha GPL-2.0-or-later ou uma licença compatível com ela.',
                'O CMakeLists.txt da raiz referencia a libobs, por exemplo com find_package(libobs), e o repositório tem código-fonte em C ou C++.',
                'A versão mais recente no GitHub tem os arquivos do plugin anexados. O GitHub registra o SHA-256 dos arquivos enviados a uma versão, e esta plataforma usa esse valor nas verificações.',
                'A versão mais recente é uma versão imutável (immutable release). Ative as versões imutáveis nas configurações do repositório antes de publicá-la.',
                'Todos os arquivos da versão têm um atestado de proveniência de build (build provenance attestation). Gere-o no workflow de release com actions/attest-build-provenance.',
                'A versão não tem instaladores exe ou msi. Distribua as builds para Windows como arquivos zip.',
                'A versão passa nas verificações automáticas. A página Segurança descreve as verificações.',
              ],
            },
            'Esta plataforma lista apenas arquivos que podem ser baixados gratuitamente das versões públicas do GitHub. Podem ser listados os plugins que publicam os mesmos arquivos gratuitamente no GitHub e também os vendem ou recebem doações em outro lugar, e os plugins que liberam alguns recursos quando o usuário paga o autor.',
            'Plugins distribuídos apenas como arquivos pagos, sem código-fonte público, não são listados, porque esta plataforma não consegue verificar o conteúdo antes da compra.',
            'O uso de IA no desenvolvimento não afeta a listagem. As mesmas condições valem para todos os plugins, e não é preciso declarar o uso de IA.',
            'Esta plataforma não certifica segurança nem qualidade ao listar um plugin; por isso, verifique os plugins antes de usá-los.',
          ],
        },
      ],
    },
    submit: {
      title: 'Enviar um plugin',
      sections: [
        {
          heading: 'Já tem um plugin?',
          paragraphs: [
            'Conecte a IA e entre no GitHub como administrador do repositório. Isso não registra o plugin. Para registrar, envie a URL do repositório à IA e peça o registro. A instalação da skill é opcional. Conexão {{ORIGIN}}/about?lang=pt-BR#mcp',
          ],
        },
        {
          heading: 'Crie seu plugin com o Claude Code',
          paragraphs: [
            'A política de recursos dos OBS Forums (atualizada em 29 de julho de 2026) não aceita recursos escritos total ou majoritariamente com ferramentas de programação com IA: https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ Esta plataforma lista plugins com as mesmas condições, usando IA ou não, então um plugin feito com o Claude Code pode ser listado aqui.',
            'Vídeo: como criar, testar e publicar um plugin do OBS Studio com o Claude Code e esta plataforma: https://youtu.be/fHonQmddp7A Artigo (em inglês): https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            'Se você cria o seu plugin com o Claude Code, pode instalar uma skill que descreve o processo de desenvolver e publicar um plugin para o OBS Studio.',
            'Instale-a executando o seguinte em um terminal:',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            'A skill segue as condições de listagem e os critérios de revisão desta plataforma: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: 'Plugins que você pode enviar',
          paragraphs: [
            'Esta plataforma lista plugins do OBS Studio enviados pelo autor que administra o repositório no GitHub. Antes de enviar, confira se o repositório cumpre todas as condições abaixo.',
            {
              list: [
                'O repositório é público no GitHub e não está arquivado.',
                'A licença do código, na tag da versão, é aprovada pela OSI ou certificada como livre pela FSF. Esta plataforma usa a licença que o GitHub detecta no commit da tag. Plugins do OBS Studio se vinculam à libobs; por isso, escolha GPL-2.0-or-later ou uma licença compatível com ela.',
                'O CMakeLists.txt da raiz referencia a libobs, por exemplo com find_package(libobs), e o repositório tem código-fonte em C ou C++.',
                'A versão mais recente no GitHub tem os arquivos do plugin anexados. O GitHub registra o SHA-256 dos arquivos enviados a uma versão, e esta plataforma usa esse valor nas verificações.',
                'A versão mais recente é uma versão imutável (immutable release). Ative as versões imutáveis nas configurações do repositório antes de publicá-la.',
                'Todos os arquivos da versão têm um atestado de proveniência de build (build provenance attestation). Gere-o no workflow de release com actions/attest-build-provenance.',
                'A versão não tem instaladores exe ou msi. Distribua as builds para Windows como arquivos zip.',
              ],
            },
            'Vendas e apoio são tratados assim:',
            {
              list: [
                'Vender ou receber doações em outro lugar: se você publica os mesmos arquivos gratuitamente no GitHub, também pode vendê-los em uma loja externa ou receber doações. Coloque sua página de apoio ou de venda em supportUrl no .soko-kun/config.json.',
                'Liberar alguns recursos com pagamento: um plugin com recursos que o usuário libera pagando o autor pode ser listado se você declarar paidFeatures no .soko-kun/config.json.',
                'Arquivos pagos sem código-fonte público: plugins distribuídos apenas como arquivos pagos, sem código-fonte público, não são listados, porque o conteúdo não pode ser verificado antes da compra.',
              ],
            },
            'Escreva os links externos desde a primeira versão. Se uma versão posterior adicionar supportUrl, ou links no README para uma loja, uma página de apoio ou uma página de licença de materiais, essa versão aguarda a confirmação de um administrador. Enquanto isso, a versão listada antes continua listada.',
          ],
        },
        {
          heading: 'Antes de publicar',
          paragraphs: [
            'Envie a URL à IA e peça “Apenas verifique, sem registrar”. Use submit_plugin no modo de verificação até 5 vezes em 24 horas. As condições da versão usam a Latest do GitHub. Sem ela, algumas ficam sem avaliação. A revisão lê o último commit do branch padrão, não o ZIP do rascunho.',
            'Obrigatório: ative versões imutáveis e anexe ao rascunho todos os arquivos com atestados de proveniência da compilação. Não é possível adicionar arquivos depois. Para Windows, use ZIP e não anexe instaladores exe ou msi. {{ORIGIN}}/policy?lang=pt-BR',
            'Recomendado: descompacte, confira os arquivos e teste em outra instalação do OBS. A plataforma verifica os arquivos e procura APIs de rede após a publicação. A falta dessa análise por si só não exige mudar o README. Informe os dados realmente enviados e os destinos.',
            'As regras que procuram instruções para desativar um recurso de segurança ou executar um comando baixado também detectam frases que pedem para não fazer isso.',
          ],
        },
        {
          heading: 'Como enviar',
          paragraphs: [
            'Conecte seu cliente MCP a {{ORIGIN}}/mcp. No Claude Code, execute:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'Entre com sua conta do GitHub pelo cliente MCP. No Claude Code, execute /mcp e escolha plugin-soko-kun. No Codex, conecte com codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp e depois entre com codex mcp login plugin-soko-kun. Esta plataforma em si nunca recebe acesso de escrita aos seus repositórios do GitHub.',
            'Peça ao agente de IA para enviar o repositório, por exemplo: "Registre o plugin do OBS em https://github.com/<owner>/<repository>". Você também pode informar a categoria, como filtro de áudio ou dock.',
          ],
        },
        {
          heading: 'Depois do envio',
          paragraphs: [
            'Esta plataforma registra o plugin como aguardando verificação. Até que uma versão passe nas verificações, o plugin não aparece na busca nem tem página própria.',
            'As verificações rodam a cada 15 minutos e costumam terminar em algumas horas.',
            'Após pelo menos 15 minutos, peça à IA que confira a tag com list_my_plugins. Se o plugin não aparecer, confira URL, login e permissões. Se faltar só a tag, confira a publicação e a Latest no GitHub. Só a Latest é importada, sem rascunhos ou pré-lançamentos. Não registre de novo.',
            'Os tempos são estimativas. Confira no horário indicado ou mais tarde se não houver horário. Se a Latest continuar ausente, informe URL, tag, horários de publicação e da última consulta e versão listada, se souber. Contato {{ORIGIN}}/contact?lang=pt-BR',
            'Algumas versões aguardam a confirmação de um administrador. Para explicar as mudanças de uma versão assim, abra uma issue no repositório desta plataforma: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: 'Quando o envio é recusado',
          paragraphs: [
            'O agente de IA mostra o código do motivo e como corrigir; por isso, corrija a causa e envie de novo.',
            {
              list: [
                'not_admin: Você não tem permissão de administrador no repositório. Peça a um administrador para enviar.',
                'private_repository, archived_repository: Torne o repositório público ou desarquive-o.',
                'no_license: O GitHub não encontra um arquivo de licença no commit da tag da versão mais recente. Coloque na raiz do repositório um arquivo LICENSE com uma licença aprovada pela OSI ou certificada como livre pela FSF e publique uma nova versão. Plugins do OBS Studio se vinculam à libobs; por isso, use GPL-2.0-or-later ou uma licença compatível com ela.',
                'license_unrecognized: O GitHub não consegue identificar o arquivo de licença. Deixe apenas o texto padrão da licença em LICENSE. Mova avisos de direitos autorais, avisos de terceiros e licenças de materiais para NOTICE ou o README e publique uma nova versão.',
                'license_not_open: A licença não é aprovada pela OSI nem certificada como livre pela FSF. Esta plataforma lista apenas plugins com essas licenças. Mude a licença e publique uma nova versão.',
                'not_obs_plugin: Faça o CMakeLists.txt da raiz referenciar a libobs.',
                'no_release, no_verifiable_asset: Confira a versão Latest no GitHub e seus anexos.',
                'duplicate: O repositório já está registrado. Abra a página dele pela busca.',
                'name_reserved: Um plugin listado usou este nome de repositório antes de ser renomeado. Renomeie o repositório para um nome que nenhum plugin listado tenha usado e envie novamente.',
                'rate_limited: Você pode enviar até 10 vezes em 24 horas. Tente de novo mais tarde.',
                'invalid_url: Informe a URL do repositório no formato https://github.com/<owner>/<repository>.',
                'not_found: O repositório não foi encontrado. Verifique a URL e se o repositório é público.',
                'unsupported_tag: Use uma tag de versão apenas com letras, números, ".", "-" e "_", com até 100 caracteres.',
                'github_unavailable: O GitHub não respondeu normalmente. Tente de novo mais tarde.',
                'not_immutable: Ative as versões imutáveis nas configurações do repositório e publique uma nova versão.',
                'installer_not_allowed: Remova os arquivos exe e msi. Distribua as builds para Windows como arquivos zip e publique uma nova versão.',
                'no_attestation: Adicione actions/attest-build-provenance ao workflow de release para que todos os arquivos tenham atestado e publique uma nova versão.',
              ],
            },
          ],
        },
        {
          heading: 'Logotipo e imagem de descrição',
          paragraphs: [
            'Os autores podem exibir um logotipo e uma imagem de descrição. Coloque as imagens na pasta .soko-kun do repositório.',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                'Logotipo: nomeie o arquivo como logo. Mantenha-o com até 256 KB e até 1.024 px em cada lado.',
                'Imagem de descrição: nomeie o arquivo como image. Mantenha-a com até 1,5 MB e até 4.096 px em cada lado. Imagens GIF são reproduzidas como animações.',
              ],
            },
            'Esta plataforma não aceita SVG, que pode conter scripts; por isso, use a extensão png, jpg, jpeg, gif ou webp.',
            'Depois de alterar uma imagem, publique uma nova versão. A plataforma sincroniza as imagens após a inclusão dessa versão no catálogo.',
            'Esta plataforma não exibe imagens que não atendem a essas condições; por isso, verifique as condições se uma imagem não aparecer.',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            'Em .soko-kun/config.json, os autores podem declarar o nome de exibição e os sistemas operacionais suportados, além de recursos pagos, serviços externos pagos, restrições dos materiais incluídos e uma página de apoio. Coloque o arquivo na mesma pasta .soko-kun das imagens.',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name: O nome de exibição, de 1 a 60 caracteres. Sem ele, esta plataforma mostra o nome do repositório.',
                'os: Um array com windows, macos e linux. Com ele, esta plataforma lista os arquivos dos sistemas declarados e os arquivos cujo sistema não pode ser deduzido pelo nome, e oculta os arquivos deduzidos como de outro sistema. Sem ele, esta plataforma deduz o sistema pelos nomes dos arquivos.',
                'paidFeatures: true se alguns recursos forem liberados mediante pagamento ao autor; caso contrário, false.',
                'paidServices: Um array com os nomes dos serviços pagos que o usuário precisa contratar à parte, incluindo serviços para os quais o usuário fornece a própria chave de API paga. Até 5 nomes, de até 60 caracteres cada. Use [] se não houver nenhum.',
                'restrictedAssets: true se materiais incluídos, como modelos, sons, fontes ou imagens, proibirem o uso comercial ou tiverem outras restrições; caso contrário, false. Informe a origem e a licença de cada material incluído no README ou em um arquivo NOTICE.',
                'supportUrl: A URL https da sua página de apoio ou de venda. Só são aceitos booth.pm, gumroad.com, itch.io, patreon.com, ko-fi.com e seus subdomínios, e https://github.com/sponsors/<conta>.',
              ],
            },
            'Todos os campos são opcionais. Sem as quatro declarações, a página do plugin e as respostas do MCP mostram que o autor não as declarou.',
            'As declarações são feitas pelo autor, e esta plataforma não as verifica. A obrigação "Não publique informações falsas", nos termos de uso, também se aplica a elas. A revisão aponta uma recomendação quando o README e as declarações não coincidem.',
            'Esta plataforma lê o arquivo na tag de cada nova versão; por isso, publique uma nova versão depois de alterar o arquivo.',
            'Esta plataforma não lista uma versão cujo arquivo não seja JSON válido, cujo name ou os seja inválido, ou que não tenha arquivos para os sistemas declarados. Um valor inválido nas quatro declarações é ignorado e tratado como não declarado, sem impedir a listagem. list_my_plugins e o modo de verificação do submit_plugin o informam em notices.',
            'Escreva supportUrl desde a primeira versão. Adicioná-lo em uma versão posterior faz essa versão aguardar a confirmação de um administrador.',
            'Quando a versão listada não declara nenhum dos quatro campos, list_my_plugins retorna declarations_missing em notices. Isso não impede a listagem.',
          ],
        },
        {
          heading: 'Atualizar e retirar',
          paragraphs: [
            'Para atualizar a listagem, publique uma nova versão no GitHub. Esta plataforma a obtém automaticamente e a lista depois que ela passa nas verificações. Esta plataforma também atualiza o resumo a partir da descrição do repositório.',
            'Se uma nova versão não for listada, peça ao agente de IA para verificá-la com list_my_plugins. O agente mostra o motivo e como corrigir.',
            'Para retirar a listagem, torne o repositório privado ou exclua-o. Você também pode pedir a retirada como descrito na página Denunciar.',
          ],
        },
        {
          heading: 'Proteger suas versões',
          paragraphs: [
            'Crie a tag de cada versão em um commit do branch padrão. Uma versão cuja tag aponta para um commit fora do branch padrão aguarda a confirmação de um administrador.',
            'Estas configurações são opcionais para a listagem.',
            'No branch padrão, use um ruleset que exija pull requests (PRs) e bloqueie pushes forçados e exclusão. Se trabalhar sozinho, exija zero aprovações e não permita exceções para poder mesclar seus PRs. Em equipe, exija aprovação. A análise combina os rulesets aplicáveis, inclusive os da organização e os definidos por nome de branch. Ela desconsidera o número de aprovações e a proteção clássica de branches. Como alguém com acesso à sua conta ainda pode mesclar PRs, um administrador verifica versões suspeitas.',
            'Ative Dependency graph, Dependabot alerts e Dependabot security updates para receber alertas de vulnerabilidades e PRs de correção. Para avaliar cada urgência, desative Grouped security updates e não agrupe atualizações de segurança no YAML. Revise as alterações e os resultados da CI antes de mesclar manualmente.',
            'Agrupe as atualizações rotineiras do Dependabot version updates em um PR semanal para reduzir o trabalho de revisão. Este exemplo de .github/dependabot.yml limita o GitHub Actions a um PR de atualização de versão aberto.',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: 'Renomear ou transferir o repositório',
          paragraphs: [
            'Esta plataforma acompanha o repositório pelo ID do GitHub, então você não precisa fazer nada ao renomear o repositório. A listagem passa para o novo nome em até 15 minutos, e os links para o nome antigo redirecionam para o novo.',
            'Não crie outro repositório com o nome antigo. Esta plataforma reserva o nome antigo para o plugin renomeado e não registra outro repositório com ele.',
            'Se você transferir o repositório para outra conta ou organização, a versão listada continua listada, e um administrador revisa a próxima versão antes de listá-la.',
            'Para mudar o nome de exibição, altere name em .soko-kun/config.json e publique uma nova versão.',
          ],
        },
      ],
    },
    security: {
      title: 'Segurança e isenção de responsabilidade',
      sections: [
        {
          heading: 'Verificações automáticas',
          paragraphs: [
            'Esta plataforma verifica cada nova versão antes de listá-la. Ela lista apenas versões que passam nas verificações.',
            {
              list: [
                'Proveniência: Todos os arquivos precisam ter um atestado de proveniência de build. Um workflow do GitHub Actions verifica a assinatura. O workflow também confirma que o atestado corresponde ao repositório, à tag da versão, ao commit da tag e ao workflow de release registrado para o plugin.',
                'Versão imutável: A versão precisa ser imutável. Os arquivos de uma versão imutável não podem ser substituídos depois da publicação.',
                'Consulta de malware: O SHA-256 de cada arquivo, publicado pelo GitHub, é consultado no MalwareBazaar, um banco de dados de malware conhecido. Os arquivos listados são consultados de novo regularmente.',
                'Mudanças desde a versão listada: As mudanças da versão listada até a nova versão são verificadas com regras. Uma versão que corresponde a uma regra aguarda a confirmação de um administrador.',
                'Revisão das práticas de desenvolvimento: Itens que os arquivos do repositório decidem, como actions fixadas e opções de build, são verificados por regras. Apenas os itens que exigem ler texto, como a explicação no README sobre os dados que o plugin envia, são avaliados por um LLM, com fatos calculados pelo catálogo. A revisão não lê todo o código-fonte: o catálogo procura no código o uso de APIs de rede e lê alguns arquivos de teste para um critério. O LLM recebe apenas os primeiros 32.768 caracteres do README, então explique no início do README os dados que o plugin envia. Instruções que desativam um recurso de segurança ou executam um comando baixado são verificadas no README, nas notas da versão e nos outros documentos do repositório, incluindo edições das notas da versão após a listagem. Após a listagem, o README do branch padrão também é verificado uma vez por dia; se surgir uma nova instrução, nenhuma versão do plugin é listada até que um administrador a confirme. Os critérios se baseiam em preocupações e recomendações publicadas por um desenvolvedor de plugins do OBS. Uma versão com um apontamento grave aguarda a confirmação de um administrador.',
                'Licença: A licença que o GitHub detecta no commit da tag da versão deve ser aprovada pela OSI ou certificada como livre pela FSF, segundo a SPDX License List. Nenhum LLM é usado nessa verificação. A condição também vale para versões listadas antes de ela existir.',
              ],
            },
            'Os critérios da revisão são públicos no GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            'Versões que não passaram nas verificações não são exibidas. Até que uma nova versão passe, a versão listada anteriormente continua listada.',
            'Um arquivo apontado como malicioso suspende o plugin. Um administrador também pode suspender uma versão.',
            'As versões suspensas são anunciadas na página de avisos {{ORIGIN}}/notices com a versão, o SHA-256 de cada arquivo e o período em que foram listadas aqui. A página do plugin também mostra um aviso.',
          ],
        },
        {
          heading: 'Limites das verificações',
          paragraphs: [
            'A consulta de malware detecta apenas ameaças já conhecidas pelo MalwareBazaar. Malwares novos ou direcionados podem não ser detectados; por isso, use os plugins com cuidado mesmo quando nada for detectado.',
            'O SHA-256 identifica o arquivo que o GitHub servia no momento do registro. Compare o SHA-256 do arquivo baixado com o valor mostrado aqui.',
            'A verificação de licença considera apenas o tipo de licença que o GitHub detecta no arquivo LICENSE. Ela não verifica se as licenças das dependências e dos materiais incluídos são compatíveis com ela.',
            'Recursos pagos, serviços externos pagos e restrições dos materiais incluídos são declarados pelo autor. Esta plataforma não os verifica. A revisão só encontra divergências com as declarações no que o README informa.',
          ],
        },
        {
          heading: 'Isenção de responsabilidade',
          paragraphs: [
            'O serviço é fornecido como está, sem garantia de qualquer tipo. A instalação de plugins é por sua conta e risco. Os autores de cada plugin são responsáveis por seu software.',
            'A licença e as declarações exibidas aqui também não são uma garantia. A licença é o que o GitHub detectou, e as declarações são feitas pelo autor. Confira as condições de uso no texto da licença e no README de cada plugin.',
          ],
        },
      ],
    },
    report: {
      title: 'Denunciar',
      sections: [
        {
          heading: 'Denúncias públicas',
          paragraphs: [
            'Informe dados incorretos ou problemas de política como issue no repositório do GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            'Informe aqui também declarações incorretas na página de um plugin: recursos pagos, serviços externos pagos, restrições dos materiais incluídos e a página de apoio.',
          ],
        },
        {
          heading: 'Denúncias privadas',
          paragraphs: [
            'Informe suspeitas de malware ou problemas de segurança de forma privada pelo private vulnerability reporting do GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            'As denúncias são analisadas por uma pessoa. Uma denúncia, por si só, não suspende uma listagem. Quando um perigo claro é confirmado, a listagem é suspensa e continua suspensa mesmo que o repositório mude.',
          ],
        },
        {
          heading: 'Contato',
          paragraphs: [
            'Envie outras dúvidas ao contato do desenvolvedor exibido pelo botão abaixo.',
            { contact: true },
          ],
        },
      ],
    },
    terms: {
      title: 'Termos de uso',
      sections: [
        {
          heading: 'Aplicação',
          paragraphs: [
            'Data de criação: 9 de novembro de 2026',
            'Estes termos se aplicam a todos que usam o site e o endpoint MCP do Plugin Soko-kun (esta plataforma); por isso, use esta plataforma somente após concordar com estes termos.',
            'A versão em japonês destes termos prevalece, e as outras versões são traduções de referência.',
          ],
        },
        {
          heading: 'O que esta plataforma oferece',
          paragraphs: [
            'Esta plataforma coleta no GitHub informações sobre plugins do OBS Studio, as lista e orienta os usuários aos arquivos que os autores publicaram no GitHub.',
            'Esta plataforma não hospeda arquivos e não garante a segurança, a qualidade ou o funcionamento dos plugins; por isso, verifique os plugins antes de usá-los.',
          ],
        },
        {
          heading: 'Obrigações dos autores que enviam plugins',
          paragraphs: [
            'Os autores que enviam plugins devem seguir estas regras.',
            {
              list: [
                'Envie apenas repositórios que você administra.',
                'Não publique informações falsas.',
                'Não distribua malware nem programas que prejudiquem usuários.',
                'Não viole direitos de terceiros.',
              ],
            },
          ],
        },
        {
          heading: 'Atos proibidos',
          paragraphs: [
            'Não faça nenhuma das ações abaixo.',
            {
              list: [
                'Prejudicar a operação desta plataforma com envios ou solicitações em massa.',
                'Acessar sem autorização ou explorar vulnerabilidades.',
                'Interferir com outros usuários ou com o operador.',
                'Violar leis ou regulamentos.',
              ],
            },
          ],
        },
        {
          heading: 'Suspensão e remoção de listagens',
          paragraphs: [
            'O operador pode suspender ou remover uma listagem sem aviso prévio quando confirmar uma violação destes termos ou um perigo aos usuários.',
          ],
        },
        {
          heading: 'Isenção de responsabilidade',
          paragraphs: [
            'O operador não se responsabiliza por danos decorrentes do uso desta plataforma ou da instalação de plugins, exceto em casos de dolo ou culpa grave do operador.',
            'O operador pode alterar o conteúdo desta plataforma, ou suspendê-la ou encerrá-la, sem aviso.',
          ],
        },
        {
          heading: 'Alterações destes termos',
          paragraphs: [
            'O operador altera estes termos quando necessário e publica nesta página os termos alterados e a data de vigência; por isso, confira esta página regularmente.',
          ],
        },
        {
          heading: 'Lei aplicável e foro',
          paragraphs: [
            'Estes termos são regidos pelas leis do Japão.',
            'O tribunal distrital com jurisdição sobre o endereço do operador é o foro exclusivo de primeira instância para disputas sobre estes termos ou esta plataforma.',
          ],
        },
        {
          heading: 'Contato',
          paragraphs: [
            'Envie dúvidas sobre estes termos ao contato do desenvolvedor exibido pelo botão abaixo.',
            { contact: true },
          ],
        },
      ],
    },
    privacy: {
      title: 'Política de privacidade',
      sections: [
        {
          heading: 'Política de privacidade',
          paragraphs: [
            'A versão em japonês desta política de privacidade prevalece, e as outras versões são traduções de referência.',
          ],
        },
        {
          heading: 'O que é armazenado',
          paragraphs: [
            'Ao entrar para enviar um plugin, o serviço armazena seu ID de usuário e nome de login do GitHub, além do token de acesso do GitHub necessário para verificar as permissões do repositório e do token de atualização usado para renová-lo. Os tokens são armazenados criptografados e usados apenas para verificar permissões nos repositórios que você envia.',
            'Para limitar abusos, o serviço armazena por pouco tempo um hash irreversível do seu endereço IP. Navegar pelo catálogo não usa cookies, exceto um que lembra o idioma escolhido.',
            'O texto enviado pelo botão Buscar com a IA do Google não é armazenado pelo serviço. Ele é passado ao Modo IA do Google, onde vale a Política de Privacidade do Google.',
          ],
        },
        {
          heading: 'Suas opções',
          paragraphs: [
            'Você pode revogar o acesso a qualquer momento nas configurações do GitHub, em Applications. Para pedir a exclusão dos seus dados, envie uma denúncia privada como descrito na página Denunciar.',
          ],
        },
        {
          heading: 'Contato',
          paragraphs: [
            'Envie outras dúvidas ao contato do desenvolvedor exibido pelo botão abaixo.',
            { contact: true },
          ],
        },
      ],
    },
  },
  'es-419': {
    about: {
      title: '¿Qué es Plugin Soko-kun?',
      sections: [
        {
          heading: 'Qué es este servicio',
          paragraphs: [
            'Plugin Soko-kun es un registro independiente y abierto de plugins de terceros para OBS Studio. Es un servicio no oficial que no tiene relación con OBS Project ni con OBS Forums.',
            'El registro no aloja archivos. Registra información de repositorios públicos de GitHub y enlaza a los archivos que los autores publican en GitHub Releases.',
            'Esta plataforma no aloja archivos; por eso, descarga los archivos directamente de GitHub.',
            'Los archivos de los plugins se pueden descargar gratis desde las versiones públicas de GitHub. No se incluyen plugins que se distribuyen solo como archivos de pago, sin código fuente público.',
            'La licencia en la página de un plugin, y si está aprobada por la OSI o certificada como libre por la FSF, es lo que esta plataforma verificó en la etiqueta de la versión incluida. Las funciones de pago, los servicios externos de pago, las restricciones de los materiales incluidos y la página de apoyo los declara el autor. Esta plataforma no verifica las declaraciones.',
          ],
        },
        {
          heading: 'Uso con agentes de IA (MCP)',
          paragraphs: [
            'Conecta un cliente MCP a la dirección /mcp de este sitio. En Claude Code, ejecuta:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'En Codex, ejecuta:',
            { code: 'codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp' },
            'Buscar y ver detalles funciona sin iniciar sesión en GitHub. Para enviar un repositorio, inicia sesión con GitHub desde el cliente MCP (en Claude Code, ejecuta /mcp; en Codex, ejecuta codex mcp login plugin-soko-kun). Esta plataforma en sí nunca obtiene acceso de escritura a tus repositorios de GitHub.',
            'Ejemplos: "Busca un plugin de pitch shift que funcione en Windows", "Registra el plugin de OBS de este repositorio de GitHub", "Revisa si la nueva versión de mi plugin está en la lista".',
            'search_plugins acepta excludePaid y excludeRestrictedAssets. Con excludePaid en true, deja fuera los plugins que declaran funciones de pago o servicios externos de pago. Con excludeRestrictedAssets en true, deja fuera los plugins que declaran restricciones en los materiales incluidos. Ninguno de los dos deja fuera los plugins sin declaraciones, así que los resultados aún pueden incluir plugins con funciones de pago o materiales restringidos.',
          ],
        },
        {
          heading: 'Apoyar el desarrollo',
          paragraphs: [
            'Plugin Soko-kun es gratuito. Si quieres ayudar con los costos de operación y el desarrollo, puedes patrocinar al desarrollador en GitHub Sponsors: https://github.com/sponsors/AllegroMoltoV',
            'El patrocinio es opcional y no afecta la publicación ni la verificación de los plugins.',
          ],
        },
      ],
    },
    policy: {
      title: 'Política de la lista',
      sections: [
        {
          heading: 'Política de la lista',
          paragraphs: [
            'Esta plataforma incluye plugins enviados por el autor que administra el repositorio de GitHub y que cumplen todas estas condiciones.',
            {
              list: [
                'El repositorio es público en GitHub y no está archivado.',
                'La licencia del código, en la etiqueta de la versión, está aprobada por la OSI o certificada como libre por la FSF. Esta plataforma usa la licencia que GitHub detecta en el commit de la etiqueta. Los plugins de OBS Studio se enlazan con libobs; por eso, elige GPL-2.0-or-later o una licencia compatible con ella.',
                'El CMakeLists.txt de la raíz hace referencia a libobs, por ejemplo con find_package(libobs), y el repositorio tiene código fuente en C o C++.',
                'La versión más reciente en GitHub tiene los archivos del plugin adjuntos. GitHub registra el SHA-256 de los archivos que subes a una versión, y esta plataforma usa ese valor en las revisiones.',
                'La versión más reciente es una versión inmutable (immutable release). Activa las versiones inmutables en la configuración del repositorio antes de publicarla.',
                'Todos los archivos de la versión tienen una atestación de procedencia de compilación (build provenance attestation). Créala en el workflow de publicación con actions/attest-build-provenance.',
                'La versión no incluye instaladores exe ni msi. Distribuye las compilaciones para Windows como archivos zip.',
                'La versión pasa las revisiones automáticas. La página Seguridad describe las revisiones.',
              ],
            },
            'Esta plataforma solo incluye archivos que se pueden descargar gratis desde las versiones públicas de GitHub. Se pueden incluir los plugins que publican los mismos archivos gratis en GitHub y además los venden o reciben donaciones en otro lugar, y los plugins que desbloquean algunas funciones cuando el usuario le paga al autor.',
            'No se incluyen plugins que se distribuyen solo como archivos de pago, sin código fuente público, porque esta plataforma no puede revisar su contenido antes de la compra.',
            'Haber usado IA en el desarrollo no afecta la lista. Las mismas condiciones aplican a todos los plugins y no es necesario declarar el uso de IA.',
            'Esta plataforma no certifica la seguridad ni la calidad al incluir un plugin; por eso, revisa los plugins antes de usarlos.',
          ],
        },
      ],
    },
    submit: {
      title: 'Enviar un plugin',
      sections: [
        {
          heading: '¿Ya tienes un plugin?',
          paragraphs: [
            'Conecta la IA e inicia sesión en GitHub como administrador del repositorio. Esto no registra el plugin. Para registrarlo, envía la URL del repositorio a la IA y pide el registro. La instalación de la habilidad es opcional. Conexión {{ORIGIN}}/about?lang=es-419#mcp',
          ],
        },
        {
          heading: 'Crea tu plugin con Claude Code',
          paragraphs: [
            'La política de recursos de OBS Forums (actualizada el 29 de julio de 2026) no acepta recursos escritos total o mayormente con herramientas de programación con IA: https://obsproject.com/forum/threads/forum-resource-and-ip-policy.195980/ Esta plataforma lista plugins con las mismas condiciones, se use IA o no, así que un plugin hecho con Claude Code se puede listar aquí.',
            'Video: cómo crear, probar y publicar un plugin de OBS Studio con Claude Code y esta plataforma: https://youtu.be/fHonQmddp7A Artículo (en inglés): https://allegromoltov.medium.com/build-publish-obs-plugins-with-ai-plugin-soko-kun-ede9c92b7589',
            'Si creas tu plugin con Claude Code, puedes instalar una skill que describe el proceso de desarrollar y publicar un plugin para OBS Studio.',
            'Instálala ejecutando lo siguiente en una terminal:',
            {
              code: 'claude plugin marketplace add AllegroMoltoV/plugin-soko-kun\nclaude plugin install soko-kun-plugin-dev@plugin-soko-kun',
            },
            'La skill sigue las condiciones de publicación y los criterios de revisión de esta plataforma: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
          ],
        },
        {
          heading: 'Plugins que puedes enviar',
          paragraphs: [
            'Esta plataforma incluye plugins de OBS Studio enviados por el autor que administra el repositorio de GitHub. Antes de enviar, revisa que el repositorio cumpla todas estas condiciones.',
            {
              list: [
                'El repositorio es público en GitHub y no está archivado.',
                'La licencia del código, en la etiqueta de la versión, está aprobada por la OSI o certificada como libre por la FSF. Esta plataforma usa la licencia que GitHub detecta en el commit de la etiqueta. Los plugins de OBS Studio se enlazan con libobs; por eso, elige GPL-2.0-or-later o una licencia compatible con ella.',
                'El CMakeLists.txt de la raíz hace referencia a libobs, por ejemplo con find_package(libobs), y el repositorio tiene código fuente en C o C++.',
                'La versión más reciente en GitHub tiene los archivos del plugin adjuntos. GitHub registra el SHA-256 de los archivos que subes a una versión, y esta plataforma usa ese valor en las revisiones.',
                'La versión más reciente es una versión inmutable (immutable release). Activa las versiones inmutables en la configuración del repositorio antes de publicarla.',
                'Todos los archivos de la versión tienen una atestación de procedencia de compilación (build provenance attestation). Créala en el workflow de publicación con actions/attest-build-provenance.',
                'La versión no incluye instaladores exe ni msi. Distribuye las compilaciones para Windows como archivos zip.',
              ],
            },
            'Las ventas y el apoyo se tratan así:',
            {
              list: [
                'Vender o recibir donaciones en otro lugar: si publicas los mismos archivos gratis en GitHub, también puedes venderlos en una tienda externa o recibir donaciones. Pon tu página de apoyo o de venta en supportUrl de .soko-kun/config.json.',
                'Desbloquear algunas funciones con un pago: un plugin con funciones que el usuario desbloquea pagándole al autor se puede incluir si declaras paidFeatures en .soko-kun/config.json.',
                'Archivos de pago sin código fuente público: no se incluyen plugins que se distribuyen solo como archivos de pago, sin código fuente público, porque su contenido no se puede revisar antes de la compra.',
              ],
            },
            'Escribe los enlaces externos desde la primera versión. Si una versión posterior agrega supportUrl, o enlaces en el README a una tienda, una página de apoyo o una página de licencia de materiales, esa versión espera a que un administrador la confirme. Mientras tanto, la versión incluida antes sigue incluida.',
          ],
        },
        {
          heading: 'Antes de publicar',
          paragraphs: [
            'Envía la URL a la IA y pide “Solo verifica, sin registrar”. Usa submit_plugin en modo de comprobación hasta 5 veces en 24 horas. Las condiciones de versión usan GitHub Latest. Sin Latest algunas quedan sin evaluar. La revisión lee el último commit de la rama predeterminada, no el ZIP del borrador.',
            'Obligatorio: activa las versiones inmutables y adjunta al borrador todos los archivos con sus certificaciones de procedencia de compilación. No puedes agregar archivos después. Para Windows usa ZIP y evita adjuntar instaladores exe o msi. {{ORIGIN}}/policy?lang=es-419',
            'Recomendado: descomprime, revisa los archivos y prueba el plugin en otra instalación de OBS. Los archivos y las API de red se revisan después de publicar. La falta de ese análisis por sí sola no exige cambiar el README. Detalla los datos que envías y los destinos.',
            'Las reglas que buscan instrucciones para desactivar una función de seguridad o ejecutar un comando descargado también detectan frases que piden no hacerlo.',
          ],
        },
        {
          heading: 'Cómo enviar',
          paragraphs: [
            'Conecta tu cliente MCP a {{ORIGIN}}/mcp. En Claude Code, ejecuta:',
            { code: 'claude mcp add --transport http plugin-soko-kun {{ORIGIN}}/mcp' },
            'Inicia sesión con tu cuenta de GitHub desde el cliente MCP. En Claude Code, ejecuta /mcp y elige plugin-soko-kun. En Codex, conéctate con codex mcp add plugin-soko-kun --url {{ORIGIN}}/mcp y luego inicia sesión con codex mcp login plugin-soko-kun. Esta plataforma en sí nunca obtiene acceso de escritura a tus repositorios de GitHub.',
            'Pide al agente de IA que envíe el repositorio, por ejemplo: "Registra el plugin de OBS de https://github.com/<owner>/<repository>". También puedes indicar la categoría, como filtro de audio o panel.',
          ],
        },
        {
          heading: 'Después de enviar',
          paragraphs: [
            'Esta plataforma registra el plugin en espera de revisión. Hasta que una versión pasa las revisiones, el plugin no aparece en la búsqueda ni tiene página propia.',
            'Las revisiones se ejecutan cada 15 minutos y suelen terminar en unas horas.',
            'Tras al menos 15 minutos, pide a la IA que revise la etiqueta con list_my_plugins. Si falta el plugin, verifica la URL, el acceso y los permisos. Si solo falta la etiqueta, comprueba la publicación y GitHub Latest. Solo se importa Latest, sin borradores ni versiones preliminares. No vuelvas a registrarlo.',
            'Los tiempos son estimaciones. Consulta a la hora indicada o más tarde si no se indica hora. Si sigue faltando Latest, indica URL, etiqueta, horas de publicación y última consulta y versión listada si la conoces. Contacto {{ORIGIN}}/contact?lang=es-419',
            'Algunas versiones esperan la confirmación de un administrador. Para explicar los cambios de una versión así, abre un issue en el repositorio de esta plataforma: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
          ],
        },
        {
          heading: 'Cuando se rechaza un envío',
          paragraphs: [
            'El agente de IA muestra el código del motivo y cómo corregirlo; por eso, corrige la causa y vuelve a enviar.',
            {
              list: [
                'not_admin: No tienes permiso de administrador en el repositorio. Pide a un administrador que lo envíe.',
                'private_repository, archived_repository: Haz público el repositorio o desarchívalo.',
                'no_license: GitHub no encuentra un archivo de licencia en el commit de la etiqueta de la versión más reciente. Coloca en la raíz del repositorio un archivo LICENSE con una licencia aprobada por la OSI o certificada como libre por la FSF y publica una nueva versión. Los plugins de OBS Studio se enlazan con libobs; por eso, usa GPL-2.0-or-later o una licencia compatible con ella.',
                'license_unrecognized: GitHub no puede identificar el archivo de licencia. Deja solo el texto estándar de la licencia en LICENSE. Mueve los avisos de derechos de autor, los avisos de terceros y las licencias de materiales a NOTICE o al README y publica una nueva versión.',
                'license_not_open: La licencia no está aprobada por la OSI ni certificada como libre por la FSF. Esta plataforma solo incluye plugins con esas licencias. Cambia la licencia y publica una nueva versión.',
                'not_obs_plugin: Haz que el CMakeLists.txt de la raíz haga referencia a libobs.',
                'no_release, no_verifiable_asset: Comprueba GitHub Latest y sus archivos adjuntos.',
                'duplicate: El repositorio ya está registrado. Abre su página desde la búsqueda.',
                'name_reserved: Un plugin publicado usó este nombre de repositorio antes de cambiar de nombre. Cambia el nombre del repositorio por uno que ningún plugin publicado haya usado y envíalo de nuevo.',
                'rate_limited: Puedes enviar hasta 10 veces en 24 horas. Vuelve a intentarlo más tarde.',
                'invalid_url: Indica la URL del repositorio con el formato https://github.com/<owner>/<repository>.',
                'not_found: No se encontró el repositorio. Revisa la URL y que el repositorio sea público.',
                'unsupported_tag: Usa una etiqueta de versión solo con letras, números, ".", "-" y "_", de hasta 100 caracteres.',
                'github_unavailable: GitHub no respondió con normalidad. Vuelve a intentarlo más tarde.',
                'not_immutable: Activa las versiones inmutables en la configuración del repositorio y publica una nueva versión.',
                'installer_not_allowed: Quita los archivos exe y msi. Distribuye las compilaciones para Windows como archivos zip y publica una nueva versión.',
                'no_attestation: Agrega actions/attest-build-provenance al workflow de publicación para que todos los archivos tengan atestación, y publica una nueva versión.',
              ],
            },
          ],
        },
        {
          heading: 'Logotipo e imagen descriptiva',
          paragraphs: [
            'Los autores pueden mostrar un logotipo y una imagen descriptiva. Coloca las imágenes en la carpeta .soko-kun del repositorio.',
            { code: '.soko-kun/logo.png\n.soko-kun/image.gif' },
            {
              list: [
                'Logotipo: nombra el archivo logo. Mantenlo en 256 KB como máximo y en 1,024 px por lado como máximo.',
                'Imagen descriptiva: nombra el archivo image. Mantenla en 1.5 MB como máximo y en 4,096 px por lado como máximo. Las imágenes GIF se reproducen como animaciones.',
              ],
            },
            'Esta plataforma no acepta SVG, que puede contener scripts; por eso, usa la extensión png, jpg, jpeg, gif o webp.',
            'Después de cambiar una imagen, publica una nueva versión. La plataforma sincroniza las imágenes cuando esa versión aparece en el catálogo.',
            'Esta plataforma no muestra imágenes que no cumplen estas condiciones; por eso, revisa las condiciones si una imagen no aparece.',
          ],
        },
        {
          heading: '.soko-kun/config.json',
          paragraphs: [
            'En .soko-kun/config.json, los autores pueden declarar el nombre visible y los sistemas operativos compatibles, y también las funciones de pago, los servicios externos de pago, las restricciones de los materiales incluidos y una página de apoyo. Coloca el archivo en la misma carpeta .soko-kun que las imágenes.',
            {
              code: '{\n  "name": "Simple Mosaic",\n  "os": ["windows", "macos"],\n  "paidFeatures": false,\n  "paidServices": [],\n  "restrictedAssets": false,\n  "supportUrl": "https://github.com/sponsors/<account>"\n}',
            },
            {
              list: [
                'name: El nombre visible, de 1 a 60 caracteres. Si no lo indicas, esta plataforma muestra el nombre del repositorio.',
                'os: Un arreglo con windows, macos y linux. Si lo indicas, esta plataforma incluye los archivos de los sistemas declarados y los archivos cuyo sistema no se puede deducir del nombre, y oculta los archivos que deduce que son de otro sistema. Si no lo indicas, esta plataforma deduce el sistema a partir de los nombres de los archivos.',
                'paidFeatures: true si algunas funciones se desbloquean pagándole al autor; si no, false.',
                'paidServices: Un arreglo con los nombres de los servicios de pago que el usuario debe contratar aparte, incluidos los servicios para los que el usuario aporta su propia clave de API de pago. Hasta 5 nombres de hasta 60 caracteres cada uno. Escribe [] si no hay ninguno.',
                'restrictedAssets: true si los materiales incluidos, como modelos, sonidos, fuentes o imágenes, prohíben el uso comercial o tienen otras restricciones; si no, false. Indica el origen y la licencia de cada material incluido en el README o en un archivo NOTICE.',
                'supportUrl: La URL https de tu página de apoyo o de venta. Solo se aceptan booth.pm, gumroad.com, itch.io, patreon.com, ko-fi.com y sus subdominios, y https://github.com/sponsors/<cuenta>.',
              ],
            },
            'Todos los campos son opcionales. Sin las cuatro declaraciones, la página del plugin y las respuestas del MCP muestran que el autor no las declaró.',
            'Las declaraciones las hace el autor, y esta plataforma no las verifica. La obligación "No publiques información falsa" de los términos de uso también se aplica a ellas. La revisión señala una recomendación cuando el README y las declaraciones no coinciden.',
            'Esta plataforma lee el archivo en la etiqueta de cada nueva versión; por eso, publica una nueva versión después de cambiar el archivo.',
            'Esta plataforma no incluye una versión cuyo archivo no es JSON válido, cuyo name u os no es válido, o que no tiene archivos para los sistemas declarados. Un valor no válido en las cuatro declaraciones se ignora y se trata como no declarado, sin detener la inclusión. list_my_plugins y el modo de comprobación de submit_plugin lo informan en notices.',
            'Escribe supportUrl desde la primera versión. Si lo agregas en una versión posterior, esa versión espera a que un administrador la confirme.',
            'Cuando la versión incluida no declara ninguno de los cuatro campos, list_my_plugins devuelve declarations_missing en notices. Esto no detiene la inclusión.',
          ],
        },
        {
          heading: 'Actualizar y retirar',
          paragraphs: [
            'Para actualizar la publicación, publica una nueva versión en GitHub. Esta plataforma la obtiene automáticamente y la incluye después de que pasa las revisiones. Esta plataforma también actualiza el resumen a partir de la descripción del repositorio.',
            'Si una nueva versión no aparece en la lista, pide al agente de IA que la revise con list_my_plugins. El agente muestra el motivo y cómo corregirlo.',
            'Para retirar la publicación, haz privado el repositorio o elimínalo. También puedes pedir el retiro como se describe en la página Reportar.',
          ],
        },
        {
          heading: 'Proteger tus versiones',
          paragraphs: [
            'Crea la etiqueta de cada versión en un commit de la rama predeterminada. Una versión cuya etiqueta apunta a un commit fuera de la rama predeterminada espera la confirmación de un administrador.',
            'Estas opciones son recomendaciones y no son requisitos de publicación.',
            'En la rama predeterminada, usa un ruleset que exija solicitudes de incorporación de cambios (PR) y bloquee los envíos forzados y la eliminación. Si trabajas sin colaboradores, exige cero aprobaciones y no permitas excepciones para poder fusionar tus PR. En equipo, exige aprobación. La revisión combina los rulesets aplicables, incluidos los de la organización y los asignados por nombre de rama. No cuenta las aprobaciones ni la protección clásica de ramas. Como alguien con acceso a tu cuenta aún podría fusionar PR, un administrador revisa las versiones sospechosas.',
            'Activa Dependency graph, Dependabot alerts y Dependabot security updates para recibir alertas de vulnerabilidades y PR de corrección. Para evaluar cada urgencia, desactiva Grouped security updates y evita agrupar actualizaciones de seguridad en YAML. Revisa los cambios y los resultados de CI antes de fusionar manualmente.',
            'Agrupa las actualizaciones habituales de Dependabot version updates en un PR semanal para reducir el trabajo de revisión. Este ejemplo de .github/dependabot.yml limita a uno los PR abiertos de actualización de versiones de GitHub Actions.',
            { code: dependabotExample },
            'https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference',
          ],
        },
        {
          id: 'rename',
          heading: 'Cambiar el nombre o transferir el repositorio',
          paragraphs: [
            'Esta plataforma sigue el repositorio por su ID de GitHub, así que no necesitas hacer nada al cambiar el nombre del repositorio. La publicación pasa al nuevo nombre en un máximo de 15 minutos, y los enlaces al nombre anterior redirigen al nuevo.',
            'No crees otro repositorio con el nombre anterior. Esta plataforma reserva el nombre anterior para el plugin renombrado y no registra otro repositorio con ese nombre.',
            'Si transfieres el repositorio a otra cuenta u organización, la versión publicada sigue publicada, y un administrador revisa la siguiente versión antes de publicarla.',
            'Para cambiar el nombre visible, cambia name en .soko-kun/config.json y publica una nueva versión.',
          ],
        },
      ],
    },
    security: {
      title: 'Seguridad y descargo de responsabilidad',
      sections: [
        {
          heading: 'Revisiones automáticas',
          paragraphs: [
            'Esta plataforma revisa cada nueva versión antes de incluirla. Solo incluye versiones que pasan las revisiones.',
            {
              list: [
                'Procedencia: Todos los archivos deben tener una atestación de procedencia de compilación. Un workflow de GitHub Actions verifica su firma. El workflow también confirma que la atestación coincide con el repositorio, la etiqueta de la versión, el commit de la etiqueta y el workflow de publicación registrado para el plugin.',
                'Versión inmutable: La versión debe ser inmutable. Los archivos de una versión inmutable no se pueden reemplazar después de publicarla.',
                'Consulta de malware: El SHA-256 de cada archivo, publicado por GitHub, se consulta en MalwareBazaar, una base de datos de malware conocido. Los archivos incluidos se vuelven a consultar con regularidad.',
                'Cambios desde la versión incluida: Los cambios desde la versión incluida hasta la nueva versión se revisan con reglas. Una versión que coincide con una regla espera la confirmación de un administrador.',
                'Revisión de prácticas de desarrollo: Los elementos que deciden los archivos del repositorio, como las actions fijadas y las opciones de compilación, se comprueban con reglas. Solo los elementos que requieren leer texto, como la explicación del README sobre los datos que envía el plugin, los evalúa un LLM, con hechos calculados por el catálogo. La revisión no lee todo el código fuente: el catálogo busca en el código el uso de APIs de red y lee algunos archivos de prueba para un criterio. El LLM recibe solo los primeros 32.768 caracteres del README, así que explica al principio del README los datos que envía el plugin. Las instrucciones que desactivan una función de seguridad o ejecutan un comando descargado se comprueban en el README, las notas de la versión y los otros documentos del repositorio, incluidas las ediciones de las notas de la versión después de publicarse. Después de publicarse, el README de la rama predeterminada también se comprueba una vez al día; si aparece una nueva instrucción, no se publica ninguna versión del plugin hasta que un administrador la confirme. Los criterios se basan en preocupaciones y recomendaciones que publicó un desarrollador de plugins de OBS. Una versión con una observación grave espera la confirmación de un administrador.',
                'Licencia: La licencia que GitHub detecta en el commit de la etiqueta de la versión debe estar aprobada por la OSI o certificada como libre por la FSF, según la SPDX License List. Esta revisión no usa ningún LLM. La condición también se aplica a las versiones incluidas antes de que existiera.',
              ],
            },
            'Los criterios de la revisión son públicos en GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md',
            'Las versiones que no pasaron las revisiones no se muestran. Hasta que una nueva versión pasa, la versión incluida anteriormente sigue en la lista.',
            'Un archivo marcado como malicioso suspende el plugin. Un administrador también puede suspender una versión.',
            'Las versiones suspendidas se anuncian en la página de avisos {{ORIGIN}}/notices con la versión, el SHA-256 de cada archivo y el periodo en que estuvieron en la lista aquí. La página del plugin también muestra una advertencia.',
          ],
        },
        {
          heading: 'Límites de las revisiones',
          paragraphs: [
            'La consulta de malware solo detecta amenazas ya conocidas por MalwareBazaar. El malware nuevo o dirigido podría no detectarse; por eso, usa los plugins con cuidado aunque no haya detecciones.',
            'El SHA-256 identifica el archivo que GitHub entregaba al momento del registro. Compara el SHA-256 del archivo descargado con el valor que se muestra aquí.',
            'La revisión de la licencia solo mira el tipo de licencia que GitHub detecta en el archivo LICENSE. No comprueba si las licencias de las dependencias y de los materiales incluidos son compatibles con ella.',
            'Las funciones de pago, los servicios externos de pago y las restricciones de los materiales incluidos los declara el autor. Esta plataforma no los verifica. La revisión solo puede encontrar diferencias con las declaraciones en lo que indica el README.',
          ],
        },
        {
          heading: 'Descargo de responsabilidad',
          paragraphs: [
            'El servicio se ofrece tal cual, sin garantía de ningún tipo. Instalas plugins bajo tu propio riesgo. Los autores de cada plugin son responsables de su software.',
            'La licencia y las declaraciones que se muestran aquí tampoco son una garantía. La licencia es lo que GitHub detectó, y las declaraciones las hace el autor. Revisa las condiciones de uso en el texto de la licencia y en el README de cada plugin.',
          ],
        },
      ],
    },
    report: {
      title: 'Reportar',
      sections: [
        {
          heading: 'Reportes públicos',
          paragraphs: [
            'Reporta información incorrecta o problemas de política como issue en el repositorio de GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/issues',
            'Reporta aquí también las declaraciones incorrectas en la página de un plugin: funciones de pago, servicios externos de pago, restricciones de los materiales incluidos y la página de apoyo.',
          ],
        },
        {
          heading: 'Reportes privados',
          paragraphs: [
            'Reporta sospechas de malware o problemas de seguridad en privado mediante el private vulnerability reporting de GitHub: https://github.com/AllegroMoltoV/plugin-soko-kun/security/advisories/new',
            'Una persona revisa los reportes. Un reporte por sí solo no suspende una publicación. Cuando se confirma un peligro claro, la publicación se suspende y sigue suspendida aunque el repositorio cambie.',
          ],
        },
        {
          heading: 'Contacto',
          paragraphs: [
            'Envía otras consultas al contacto del desarrollador que muestra el botón de abajo.',
            { contact: true },
          ],
        },
      ],
    },
    terms: {
      title: 'Términos de uso',
      sections: [
        {
          heading: 'Aplicación',
          paragraphs: [
            'Fecha de establecimiento: 9 de noviembre de 2026',
            'Estos términos se aplican a todas las personas que usan el sitio web y el endpoint MCP de Plugin Soko-kun (esta plataforma); por eso, usa esta plataforma solo después de aceptar estos términos.',
            'La versión en japonés de estos términos prevalece, y las demás versiones son traducciones de referencia.',
          ],
        },
        {
          heading: 'Lo que ofrece esta plataforma',
          paragraphs: [
            'Esta plataforma recopila de GitHub información sobre plugins de OBS Studio, la publica y guía a los usuarios a los archivos que los autores publicaron en GitHub.',
            'Esta plataforma no aloja archivos ni garantiza la seguridad, la calidad o el funcionamiento de los plugins; por eso, revisa los plugins antes de usarlos.',
          ],
        },
        {
          heading: 'Obligaciones de los autores que envían plugins',
          paragraphs: [
            'Los autores que envían plugins deben seguir estas reglas.',
            {
              list: [
                'Envía solo repositorios que administras.',
                'No publiques información falsa.',
                'No distribuyas malware ni programas que dañen a los usuarios.',
                'No infrinjas los derechos de terceros.',
              ],
            },
          ],
        },
        {
          heading: 'Actos prohibidos',
          paragraphs: [
            'No hagas ninguna de estas acciones.',
            {
              list: [
                'Perjudicar la operación de esta plataforma con envíos o solicitudes masivos.',
                'Acceder sin autorización o aprovechar vulnerabilidades.',
                'Interferir con otros usuarios o con el operador.',
                'Infringir leyes o reglamentos.',
              ],
            },
          ],
        },
        {
          heading: 'Suspensión y retiro de publicaciones',
          paragraphs: [
            'El operador puede suspender o retirar una publicación sin aviso previo cuando confirme una infracción de estos términos o un peligro para los usuarios.',
          ],
        },
        {
          heading: 'Descargo de responsabilidad',
          paragraphs: [
            'El operador no es responsable de los daños derivados del uso de esta plataforma o de la instalación de plugins, salvo en casos de dolo o culpa grave del operador.',
            'El operador puede cambiar el contenido de esta plataforma, o suspenderla o terminarla, sin aviso.',
          ],
        },
        {
          heading: 'Cambios en estos términos',
          paragraphs: [
            'El operador cambia estos términos cuando es necesario y publica en esta página los términos modificados y su fecha de vigencia; por eso, revisa esta página con regularidad.',
          ],
        },
        {
          heading: 'Ley aplicable y jurisdicción',
          paragraphs: [
            'Estos términos se rigen por las leyes de Japón.',
            'El tribunal de distrito con jurisdicción sobre el domicilio del operador es el tribunal exclusivo de primera instancia para las disputas sobre estos términos o esta plataforma.',
          ],
        },
        {
          heading: 'Contacto',
          paragraphs: [
            'Envía tus preguntas sobre estos términos al contacto del desarrollador que muestra el botón de abajo.',
            { contact: true },
          ],
        },
      ],
    },
    privacy: {
      title: 'Política de privacidad',
      sections: [
        {
          heading: 'Política de privacidad',
          paragraphs: [
            'La versión en japonés de esta política de privacidad prevalece, y las demás versiones son traducciones de referencia.',
          ],
        },
        {
          heading: 'Qué se guarda',
          paragraphs: [
            'Al iniciar sesión para enviar un plugin, el servicio guarda tu ID de usuario y nombre de inicio de sesión de GitHub, y el token de acceso de GitHub necesario para revisar los permisos del repositorio, junto con el token de actualización usado para renovarlo. Los tokens se guardan cifrados y solo se usan para revisar permisos en los repositorios que envías.',
            'Para limitar abusos, el servicio guarda por poco tiempo un hash irreversible de tu dirección IP. Navegar por el catálogo no usa cookies, salvo una que recuerda el idioma elegido.',
            'El texto que envías con el botón Buscar con la IA de Google no se guarda en el servicio. Se pasa al Modo IA de Google, donde aplica la Política de Privacidad de Google.',
          ],
        },
        {
          heading: 'Tus opciones',
          paragraphs: [
            'Puedes revocar el acceso en cualquier momento en la configuración de GitHub, en Applications. Para pedir que se borren tus datos, envía un reporte privado como se describe en la página Reportar.',
          ],
        },
        {
          heading: 'Contacto',
          paragraphs: [
            'Envía otras consultas al contacto del desarrollador que muestra el botón de abajo.',
            { contact: true },
          ],
        },
      ],
    },
  },
};
