# Diagrams

Every diagram for the ASICA CMS, grouped by kind. Each one is a PlantUML source (`.puml`)
with a rendered PNG next to it. To edit or add a diagram, see [README.md](README.md).

The diagrams describe the **planned** CMS in [docs/cms](../cms/README.md). When a PR
changes the design, it updates the matching diagram in the same PR
([coding standards](../CODING_STANDARDS.md#documentation)).

| Folder | Diagrams |
|---|---|
| [architecture/](#architecture) | System context, containers, deployment |
| [planning/](#planning) | Roadmap breakdown, issue dependencies |
| [uml-class-diagrams/](#uml-class-diagrams) | Domain model, auth and media, backend layers |
| [uml-component-diagrams/](#uml-component-diagrams) | Backend components, frontend components |
| [uml-sequence-diagrams/](#uml-sequence-diagrams) | Login, image upload, publish a post, contact form, events page |
| [uml-use-case-diagrams/](#uml-use-case-diagrams) | Public visitor, editors and admins |
| [../data-model/](../data-model/README.md) | Entity-relationship diagram of the MySQL tables |

---

## Architecture

Uses the [C4 model](https://c4model.com/) notation.

### System context

Who uses the site, and which outside services it depends on.
Source: [system-context.puml](architecture/system-context.puml)

![System context](architecture/system-context.png)

### Containers

The web app, the API and the database, and how they talk to each other and to
Cloudflare.
Source: [containers.puml](architecture/containers.puml)

![Containers](architecture/containers.png)

### Deployment

Where each piece runs: GitHub Pages, Vercel, managed MySQL and Cloudflare. It also notes
the serverless limits that shape the design.
Source: [deployment.puml](architecture/deployment.puml)

![Deployment](architecture/deployment.png)

---

## Planning

### Roadmap breakdown

Milestones M0 to M6 and the 28 issues under them, tracked by epic #29.
Source: [roadmap-wbs.puml](planning/roadmap-wbs.puml)

![Roadmap breakdown](planning/roadmap-wbs.png)

### Issue dependencies

Which issues must be merged before others can start. Arrows point from prerequisite to
dependent. The table version is in [roadmap.md](../cms/roadmap.md).
Source: [issue-dependencies.puml](planning/issue-dependencies.puml)

![Issue dependencies](planning/issue-dependencies.png)

---

## UML class diagrams

### Domain model

Content entities across the five modules and how they relate.
Source: [domain-model.puml](uml-class-diagrams/domain-model.puml)

![Domain model](uml-class-diagrams/domain-model.png)

### Auth and media

Users and roles, JWT handling, the auth dependencies, and the media library with its R2
service.
Source: [auth-and-media.puml](uml-class-diagrams/auth-and-media.puml)

![Auth and media](uml-class-diagrams/auth-and-media.png)

### Backend layers

How one module is layered (routers, services, schemas, models), using Events. Every
module follows the same shape.
Source: [backend-layers.puml](uml-class-diagrams/backend-layers.puml)

![Backend layers](uml-class-diagrams/backend-layers.png)

---

## UML component diagrams

### Backend components

Routers, dependencies, services and models inside `backend/app`, and the outside systems
they call.
Source: [backend-components.puml](uml-component-diagrams/backend-components.puml)

![Backend components](uml-component-diagrams/backend-components.png)

### Frontend components

App shell, public pages, admin pages, shared components and the `src/api/` layer.
Source: [frontend-components.puml](uml-component-diagrams/frontend-components.puml)

![Frontend components](uml-component-diagrams/frontend-components.png)

---

## UML sequence diagrams

### Admin login

Logging in, then making an authenticated request, including the 401 and 403 cases.
Source: [auth-login.puml](uml-sequence-diagrams/auth-login.puml)

![Admin login](uml-sequence-diagrams/auth-login.png)

### Image upload

Presign, upload straight to R2, then register the image in the media library.
Source: [image-upload.puml](uml-sequence-diagrams/image-upload.puml)

![Image upload](uml-sequence-diagrams/image-upload.png)

### Publish a blog post

Saving a draft, publishing it, and a visitor seeing it on `/blog`.
Source: [publish-post.puml](uml-sequence-diagrams/publish-post.puml)

![Publish a blog post](uml-sequence-diagrams/publish-post.png)

### Contact form

The honeypot, Turnstile and rate-limit checks, the optional email notification, and the
admin inbox.
Source: [contact-submission.puml](uml-sequence-diagrams/contact-submission.puml)

![Contact form](uml-sequence-diagrams/contact-submission.png)

### Events page

How upcoming and past events are listed, with the status computed from dates so it never
goes stale.
Source: [events-listing.puml](uml-sequence-diagrams/events-listing.puml)

![Events page](uml-sequence-diagrams/events-listing.png)

---

## UML use case diagrams

### Public visitor

Everything a visitor can do without logging in.
Source: [public-visitor.puml](uml-use-case-diagrams/public-visitor.puml)

![Public visitor](uml-use-case-diagrams/public-visitor.png)

### Editors and admins

What staff can do in the dashboard. Admins can do everything editors can, plus manage the
profile and users, and delete content.
Source: [staff-admin.puml](uml-use-case-diagrams/staff-admin.puml)

![Editors and admins](uml-use-case-diagrams/staff-admin.png)
