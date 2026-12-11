# Releasing

- The template's release workflow creates a draft. Before the draft is published, its Windows zip has been installed in a portable OBS Studio and works ([local-verification.md](local-verification.md)).
- The template's macOS `.pkg` is not signed or notarized, and Gatekeeper rejects it. Unless it is signed and notarized, `os` in `.soko-kun/config.json` leaves out macOS.
