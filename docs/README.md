# Project Varna Documentation

The root [README](../README.md) covers the project overview and setup. The [development guide](contributing.md) covers the folder structure and checks.

## Current guidance

| Document | Use it for |
|---|---|
| [Stage II review](stage-ii-review.md) | Android acceptance, security findings, stale code and sign-off decisions |
| [Current status](current-status.md) | Implemented features, recent changes, verification evidence, and limitations |
| [Architecture](architecture/README.md) | Runtime layers, navigation, scan workflow, and component ownership |
| [Development guide](contributing.md) | Project rules, semester scope, commands, privacy, and change review |
| [Roadmap](roadmap.md) | Academic closeout, presentation checks and deferred features |
| [Styling](styling.md) | NativeWind, dynamic React Native styles, and design tokens |
| [Storage](architecture/storage.md) | SQLite, photos, privacy export/deletion, and driver conventions |
| [Notifications](architecture/notifications.md) | Scheduling, reminder privacy, and native driver isolation |
| [Gatekeeper specification](ml/gatekeeper-specification.md) | Existing mobile validation policy; app threshold remains `0.575` |
| [Android memory procedure](testing/android-memory-test.md) | Manual repeated-inference checks on a device |

## Cloud sync

- [Stage II cloud sync](architecture/cloud-sync.md) · [Hosted preview](preview-sync.md) covers regular Preview, hosted Demo, erasure and Android acceptance.

## Design and reference material

- [Design notes](design.md) describe visual intent, including some planned layouts. The [screen PDFs](../assets/SC/) and [UI screenshots](../assets/Project-Varna-UI-Screenshots/) remain assets.
- [Diagram catalog](diagrams/README.md) contains the original conceptual diagrams, schema proposal, and rendered exports. These include future cloud concepts and are labeled accordingly.
- [ML integration guide PDF](references/ml-integration-guide.pdf) and [project proposal PDF](references/project-proposal.pdf) are background references rather than current implementation specifications.
- The [training workspace](../ml-training/) maintains Run 3 as the main lesion-model source. Its [Kaggle setup/handoff guide](../ml-training/run3/RUN3_SETUP.md), [provenance](../ml-training/run3/RESTORATION.json), [checkpoint location](../ml-training/run3-artifacts/README.md), [future improvement notes](../ml-training/future-work/README.md) and [Gatekeeper/custom-dataset plans](../ml-training/gatekeeper-docs/README.md) distinguish restored/maintained source from deferred work. The newer experiment has been removed from the project; maintenance does not change the mobile runtime contract or deploy a new artifact.

## Historical records

The [archive](archive/README.md) preserves earlier audits, plans, and source-review notes with their original dates and claims. Read current status and architecture before acting on an old recommendation.

## Keeping documentation current

- Update current status when behavior, verification evidence, or known limitations change; include the date and distinguish automated checks from device evidence.
- Update architecture and subsystem guides when responsibilities or data flow change.
- Update the roadmap when scope or priorities change. Preserve audit history in the archive.
- Keep project paths relative to the document containing the link. Update imports, Markdown links, and `.easignore` whenever files move.
- Keep detailed agent rules in the development guide; root entry points should link to that guide.
