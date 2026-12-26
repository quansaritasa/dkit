# Architecture decision records

One file per decision that is hard to undo **and** reaches past one control: a public contract or name, a data format, a folder or layer rule, a host or backend choice, or a change to a hard decision. The test is in `AGENTS.md`, **Logging decisions**. Smaller calls are one line in `../decisions.md`.

Name: `NNNN-short-title.md`, numbered in order, never reused. A record is never edited after it is accepted; a new record supersedes it and both link to each other.

The hard decisions in `AGENTS.md` predate this folder and stay there as the record. Records start with the next such decision.

## Template

```markdown
# NNNN. Title

Date: YYYY-MM-DD
Status: Proposed | Accepted | Superseded by NNNN

## Context
What forces the choice: the problem, the constraints, the rules that apply.

## Options
Each option in one or two lines, with what it costs.

## Decision
The option taken, and the north-star rule or owner call that settled it.

## Consequences
What gets easier, what gets harder, what must change elsewhere.
```
