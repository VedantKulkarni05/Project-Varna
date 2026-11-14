# Diagram Catalog

The diagrams and schema proposal here are historical design material. Some show future MongoDB/API synchronization, provider services, or earlier storage fields. Use [application architecture](../architecture/README.md) and [SQLite migrations](../../src/storage/db/migrations.ts) for the implemented system.

## Editable sources

- [Use cases](use_case_diagram.puml)
- [Activity flow](activity_diagram.puml)
- [Sequence flow](sequence_diagram.puml)
- Data flow: [level 0](dfd_level_0.puml), [level 1](dfd_level_1.puml), [level 2](dfd_level_2.puml)
- [Entity relationships](er_diagram.mmd)
- [Schema proposal](database_schema.puml)
- [Historical data dictionary](data-dictionary.md)

## Rendered references

- Data-flow level 0: [PNG](dfd_level_0.png), [SVG](dfd_level_0.svg)
- [Earlier rendered diagram exports](rendered/) preserve the original PNG exports and enhanced Mermaid file. Their directory layout is retained so related exports remain together.

When regenerating these diagrams, keep the output under this directory and record whether the diagram describes current behavior or a future plan.
