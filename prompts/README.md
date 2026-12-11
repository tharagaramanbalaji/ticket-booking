# AI conversation histories

This folder holds the complete, original AI conversations used to build this project. This README only explains how they are kept. It does not replace them.

| Tool | Used for | How the history is saved |
|---|---|---|
| Claude Code | Implementation | The session's original JSONL transcript |
| ChatGPT | Specification, architecture and review | The original export, or a complete copy of the conversation if export is unavailable |

## Rules

1. Every session used for the assessment is included, including unsuccessful ones.
2. Histories are not summarized, reworded or converted.
3. Credentials, personal information and local file paths are replaced with a marker such as `[REDACTED]`. Nothing else is changed.
4. Every file is checked for secrets before it is committed, because this repository is public.
5. Histories are added as the work progresses, not reconstructed at the end.

## File names

`<tool>-<number>-<topic>.<original extension>`, for example `claude-code-01-foundation.jsonl`.
