# Scaffolding from obs-plugintemplate

The first commits fix these known problems of https://github.com/obsproject/obs-plugintemplate :

- The tag check in `.github/workflows/push.yaml` accepts only tags without a `v` prefix, such as `1.0.0`. For `v1.0.0` it skips the release and still reports success.
- Copying files on Windows loses the executable bit of the scripts under `.github/scripts/` and `build-aux/`, and the symbolic links under `build-aux/`. The macOS and Ubuntu builds then fail with exit code 126.
- `.gitignore` excludes `/*` and adds paths back with `!/`, so a new top-level folder such as `tests` or `.soko-kun` stays out of commits until it is added back. Agent and editor settings are committed only when intended (`agent-editor-config`).
- The Ubuntu job installs OBS from a PPA that sometimes returns 503. apt then installs Ubuntu's older `obs-studio`, and CMake cannot find `LibObs`. apt retries failed downloads.
- The Windows package puts the DLL in `<name>/bin/64bit/`, the layout of OBS 32 and earlier, which a portable OBS 33 does not load.
- The CI builds and packages but runs no tests (see [ci-tests.md](ci-tests.md)).
