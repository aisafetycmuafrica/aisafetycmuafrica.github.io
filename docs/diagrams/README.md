# Working with diagrams

All diagrams are written in [PlantUML](https://plantuml.com/) and rendered to PNG. The
`.puml` file is the source of truth; the `.png` next to it is what GitHub shows in
[DIAGRAMS.md](DIAGRAMS.md).

## Folder layout

```
docs/diagrams/
├── _theme.iuml               # shared colours, fonts and layout engine
├── render.sh                 # renders every .puml under docs/ to PNG
├── DIAGRAMS.md               # gallery: every diagram with a short description
├── architecture/             # C4: system context, containers, deployment
├── planning/                 # roadmap breakdown, issue dependencies
├── uml-class-diagrams/
├── uml-component-diagrams/
├── uml-sequence-diagrams/
└── uml-use-case-diagrams/
```

The ER diagram lives with the data model in [`docs/data-model/`](../data-model/README.md).

## Render the PNGs

You need Java 11 or newer. From the repo root:

```bash
docs/diagrams/render.sh                                            # every diagram
docs/diagrams/render.sh docs/diagrams/uml-sequence-diagrams/auth-login.puml   # just one
```

The script downloads a pinned PlantUML jar into `.cache/` (ignored by Git) the first time
it runs. Diagrams use PlantUML's built-in Smetana layout engine, so Graphviz is not
needed.

Editor previews also work: the VS Code "PlantUML" extension renders `.puml` files as you
type (set it to use a local renderer, not a public server).

## Rules

- **One diagram per file.** The `@startuml <name>` name matches the file name, so the
  PNG gets the same name.
- **File names** are `kebab-case`, e.g. `contact-submission.puml`.
- **Start every file with a one-line comment** saying what the diagram shows, then
  `!include ../_theme.iuml` so all diagrams look the same.
- **Commit the `.puml` and the regenerated `.png` together** in the same PR. Never edit a
  PNG by hand.
- **Add every new diagram to [DIAGRAMS.md](DIAGRAMS.md)** with a short description.
- **Keep diagrams in step with the code.** If a PR changes a route, table or flow shown
  here, it updates the diagram too
  ([coding standards](../CODING_STANDARDS.md#documentation)).
- **Don't paste diagram source into public online renderers.** Render locally.
