# Project Varna Documentation

App documentation is maintained here. The root [README](../README.md) covers the project overview and setup; [AGENTS.md](../AGENTS.md) and [CLAUDE.md](../CLAUDE.md) are agent entry points.

## Current guidance

| Document | Use it for |
|---|---|
| [Current status](current-status.md) | Implemented features, recent changes, verification evidence, and limitations |
| [Architecture](architecture/README.md) | Runtime layers, navigation, scan workflow, and component ownership |
| [Development guide](contributing.md) | Project rules, semester scope, commands, privacy, and change review |
| [Roadmap](roadmap.md) | Remaining app work and deferred later-stage features |
| [Styling](styling.md) | NativeWind, dynamic React Native styles, and design tokens |
| [Storage](architecture/storage.md) | SQLite, photos, privacy export/deletion, and driver conventions |
| [Notifications](architecture/notifications.md) | Scheduling, reminder privacy, and native driver isolation |
| [Gatekeeper specification](ml/gatekeeper-specification.md) | Existing mobile validation policy; app threshold remains `0.575` |
| [Android memory procedure](testing/android-memory-test.md) | Manual repeated-inference checks on a device |

## Proposed features

- [Find a Dermatologist — feature and implementation roadmap](features/find-dermatologist/README.md) records the planned Supabase architecture and folder structure, shared 630-attempt monthly cap, eight implementation phases, and open access decisions. The integrated feature and its backend are not implemented.
- [Supabase finder setup](features/find-dermatologist/supabase-setup.md) separates dashboard setup from coding work and explains credentials, protected tables, deployment, and the demonstration ON/OFF procedure.

## Design and reference material

- [Design notes](design.md) describe visual intent, including some planned layouts. The [screen PDFs](../assets/SC/) and [UI screenshots](../assets/Project-Varna-UI-Screenshots/) remain assets.
- [Diagram catalog](diagrams/README.md) contains the original conceptual diagrams, schema proposal, and rendered exports. These include future cloud concepts and are labeled accordingly.
- [ML integration guide PDF](references/ml-integration-guide.pdf) and [project proposal PDF](references/project-proposal.pdf) are background references rather than current implementation specifications.
- Training documentation remains with the optional local `ml-training/docs/` research workspace. It is excluded from the app checkout/build workflow and may be absent on another machine; it does not define the mobile runtime contract.

## Historical records

The [archive](archive/README.md) preserves earlier audits, plans, and source-review notes with their original dates and claims. Read current status and architecture before acting on an old recommendation.

## Keeping documentation current

- Update current status when behavior, verification evidence, or known limitations change; include the date and distinguish automated checks from device evidence.
- Update architecture and subsystem guides when responsibilities or data flow change.
- Update the roadmap when scope or priorities change. Preserve audit history in the archive.
- Keep project paths relative to the document containing the link. Update imports, Markdown links, and `.easignore` whenever files move.
- Keep detailed agent rules in the development guide; root entry points should link to that guide.
