# Soko-kun Plugin Dev

A Claude Code plugin with one skill, `streaming-plugin-dev`, that describes the process of developing and publishing an OBS Studio plugin on [Plugin Soko-kun](https://soko-kun.a11v.dev/?lang=en), a free, unofficial catalog of OBS Studio plugins.

## What the skill does

For each stage from planning to the listing, the skill states what must hold: planning, scaffolding from the official [obs-plugintemplate](https://github.com/obsproject/obs-plugintemplate), implementation, verification in OBS Studio, tests in GitHub Actions, the release, and the listing. The conditions and their fixes come from Plugin Soko-kun's review and from `submit_plugin` in check mode.

The skill follows the [listing conditions and review criteria](https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/docs/design/review-criteria.md) of Plugin Soko-kun. Before planning, it tells the author that a listed plugin is free to download and that anyone can use its code commercially under the conditions of its license.

The skill asks the author for approval before each write outside the working tree.

## Install

```sh
claude plugin marketplace add AllegroMoltoV/plugin-soko-kun
claude plugin install soko-kun-plugin-dev@plugin-soko-kun
```

You can also ask Claude Code to read https://soko-kun.a11v.dev and build and publish an OBS Studio plugin. The site explains how to install this plugin.

## Network access

The plugin contains instructions and template files. The plugin itself runs nothing when installed. The template files (a GitHub Actions workflow, CMake files, and C++ tests) run only after Claude Code copies them into your plugin repository.

When Claude Code follows the skill on your computer, it may access these services:

| Service | Purpose |
| --- | --- |
| GitHub (github.com and its subdomains, githubusercontent.com) through `git` and `gh` | Creating the plugin repository, pushing, running GitHub Actions, publishing releases, downloading release files, and reading the official template and the review criteria |
| The obsproject repositories on GitHub (obs-plugintemplate, obs-studio, obs-deps) | Downloading the template, the OBS Studio source, and its prebuilt dependencies for local builds, as the official template does |
| obsproject.com and cdn-fastly.obsproject.com, or the obs-studio releases on GitHub | Downloading the official OBS Studio zip for a portable OBS |
| Plugin Soko-kun (https://soko-kun.a11v.dev) | Reading the submit page, and checking the repository against the listing conditions and submitting the plugin through the MCP server (`/mcp`) after the author signs in with GitHub |

When GitHub Actions runs the workflows in your plugin repository (the skill's test workflow, and the official template's build and release workflows), it may access these services:

| Service | Purpose |
| --- | --- |
| GitHub and the obsproject repositories on GitHub | Checking out the code and downloading the OBS Studio source and its dependencies |
| Homebrew | Installing build and format-check tools on the macOS and Ubuntu runners, as the official template does |
| Ubuntu package archives and the obsproject/obs-studio PPA on Launchpad | Installing the packages for the builds and the headless render tests on Ubuntu |
| Sigstore public-good instance (sigstore.dev) | Signing the build provenance attestations of the release files |

The plugin collects no personal data and sends nothing to the author of this plugin.

## License

MIT. See the [LICENSE](https://github.com/AllegroMoltoV/plugin-soko-kun/blob/main/LICENSE) of the repository.
