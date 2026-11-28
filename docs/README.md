# ASICA Documentation

Docs for the ASICA website and its move to a small CMS (React + Vite, FastAPI, MySQL,
Cloudflare R2). New contributors: read these in order.

| Start here | What's inside |
|---|---|
| [cms/README.md](cms/README.md) | Goals, stack, and how to claim an issue |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | Code quality rules: naming, testing, secrets, Git and PRs |
| [cms/roadmap.md](cms/roadmap.md) | Milestones and the ordered issue list (epic #29) |

| Reference | What's inside |
|---|---|
| [cms/architecture.md](cms/architecture.md) | System design, folder layout, auth, image uploads, hosting limits, env vars |
| [data-model/](data-model/README.md) | Every MySQL table, column and relationship, with the ER diagram |
| [cms/api.md](cms/api.md) | REST conventions and every endpoint |
| [cms/setup.md](cms/setup.md) | Running the project locally |
| [diagrams/](diagrams/DIAGRAMS.md) | Architecture, planning and UML diagrams |
| [cms/slides.html](cms/slides.html) | Presentation deck on the site update |

## Folder layout

```
docs/
├── README.md                 # this index
├── CODING_STANDARDS.md
├── cms/                      # CMS plan: overview, architecture, API, setup, roadmap, slides
├── data-model/               # tables and the ER diagram
└── diagrams/                 # architecture, planning and UML diagrams (PlantUML + PNG)
```
