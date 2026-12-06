# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. What the checks caught is in this change's entry in `docs/STATUS.md`. Corrections often don't show in the commits, so ask the person if they aren't in the conversation.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Look for the first time in the Done section of `docs/STATUS.md`, not in other changes' folders. A mistake seen once gets no rule, but make sure this change's entry in `docs/STATUS.md` records it, so the next round can spot it.
3. Remove anything out of date in AGENTS.md, docs/REVIEW.md, the Next section of `docs/STATUS.md` and this file. Some facts change outside the repo, such as whether CI has run (`gh run list`).
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
