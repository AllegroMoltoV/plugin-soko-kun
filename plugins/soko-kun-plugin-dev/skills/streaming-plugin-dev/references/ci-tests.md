# Tests in CI

[templates/](../templates/) has a headless render test. It starts libobs without the frontend, loads the plugin, renders its filter on GitHub-hosted runners without a GPU, and reads the pixels back. macOS and Ubuntu render with OpenGL, so the test also catches effect code that compiles only in HLSL. Comments in the templates state what to change.

- Docks and audio, which the render test does not cover, are tested by a job that starts OBS Studio.
