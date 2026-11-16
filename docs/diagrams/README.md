# Diagrams

Source files for the diagrams in the progress report, written in Mermaid.

| File | Diagram |
| --- | --- |
| use-case.mmd | Use case diagram |
| er-diagram.mmd | Database schema (ER diagram) |
| architecture.mmd | System architecture |
| activity-log-workout.mmd | Activity diagram for logging a workout |
| sequence-add-weight.mmd | Sequence diagram for adding a weight entry |

To get a PNG, paste a file's contents into https://mermaid.live and use Actions > PNG,
or render them all from this folder with:

```bash
npx @mermaid-js/mermaid-cli -i use-case.mmd -o use-case.png -b white -s 2
```
