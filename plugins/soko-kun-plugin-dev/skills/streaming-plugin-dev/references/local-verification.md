# Verifying in OBS Studio

- The portable OBS Studio comes from the official zip, with its SHA-256 checked against the published value, and runs in portable mode (`portable_mode` file or `--portable`). Without portable mode, it uses the author's profile and plugin folder. In portable mode, OBS 33 reads plugins only from `plugins\<name>\` in its own folder.
- Each OBS that the agent starts is stopped by its own process ID.
- If the author's installed OBS must be used, its profile, `user.ini`, `global.ini`, and scene collection are backed up first and restored afterwards. No profile is copied into the portable OBS or the repository, because an exported profile contains the stream key in plain text.
