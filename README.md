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
  <img src="assets/readme/setup.svg" alt="A table with five seats. The game master's laptop shows a whole dungeon map with a frame around one part. A large screen in the middle of the table shows that part to the players." width="830">
</p>

Most virtual tabletops are designed for online play, where every participant
joins from their own computer. Groups that play in person and want a digital map
on a shared screen have to adapt these tools to a setup they were not built for.

vtt-home is built for groups that sit at the same table. In the standard setup,
the game master controls everything from one device, such as a laptop, and a
second screen shows the map to the players.

## Goals

The development of vtt-home focuses on three goals:

- **Extensible and configurable:** vtt-home itself stays small and provides the
  basics: scenes, grids and tokens. Every further feature is a plugin that can be
  added, adjusted or left out for each campaign. This way, every group can
  set up vtt-home to fit its needs and only has the features it actually uses.
- **Fast and light:** vtt-home is built to use few resources, both on the
  machine that hosts it and in the browser of everyone who uses it.
- **Independent of the game system:** vtt-home contains no rules and can be used
  with any game system. Plugins can add individual features that are useful for
  certain systems.

## Plugins

The plugins developed as part of vtt-home are listed here, each with a link to
its description.

- **[Areas](frontend/plugins/areas/README.md):** shows on the map where a spell or
  another effect applies, and which tokens it hits.
- **[Initiative](frontend/plugins/initiative/README.md):** shows everyone at the
  table whose turn it is in a fight, with optional D&D rules.

## Getting started

Requires [Docker](https://www.docker.com/) and [just](https://just.systems/).

```sh
just up
just admin
```

`just admin` asks for a username and a password for the game master view. It
also resets a forgotten password.

Open <http://localhost:8080> and sign in. The link for the shared display is in
the game master view and works without signing in.

To work on vtt-home, start it with `just dev` instead. It runs at the same
address with the same data and picks up every change on its own.

On a server, put vtt-home behind a reverse proxy with HTTPS and don't leave port
8080 open to the internet. Docker opens the port even if `ufw` blocks it.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md) with
[additional permissions](LICENSE-EXCEPTIONS.md).

Work from other projects is listed in [THIRD-PARTY.md](THIRD-PARTY.md).
