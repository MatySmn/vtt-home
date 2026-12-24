<p align="center">
  <img src="assets/logo.svg" alt="vtt-home logo" width="180">
</p>

<h1 align="center">vtt-home</h1>

<p align="center">
  <strong>A virtual tabletop for in-person play.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-early%20development-d1920f" alt="Status: early development">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-5a4636" alt="License: PolyForm Noncommercial"></a>
  <img src="https://img.shields.io/badge/languages-English%20%7C%20Deutsch-76634f" alt="Languages: English, Deutsch">
</p>

<p align="center">
  <a href="assets/readme/demo.mp4">
    <img src="assets/readme/demo.webp" alt="The game master prepares a map with heroes and a hidden boss, shows it on the screen at the table and reveals the boss during the game." width="830">
  </a>
</p>

---

Existing virtual tabletops are designed for online play, where every
participant joins from their own computer. Groups that play in person and want
a digital map on a shared screen have to adapt these tools to a setup they were
not built for. vtt-home is built for this case: it supports games played at the
table rather than moving them online.

## Getting started

Requires [Docker](https://www.docker.com/) and [just](https://just.systems/).

```sh
just up
```

Open <http://localhost:8080>. The link for the shared display is in the game
master view.

To work on vtt-home, start it with `just dev` instead. It runs at the same
address with the same data and picks up every change on its own.

To protect the game master view, set `VTT_PASSWORD` in a `.env` file next to
`compose.yaml`. On a server, also put vtt-home behind HTTPS.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md) with
[additional permissions](LICENSE-EXCEPTIONS.md).
