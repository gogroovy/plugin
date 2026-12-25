---
description: Show Groovy's current or last job
disable-model-invocation: true
---

Call the `check_job` tool of the groovy connection without a job id, so it answers with the last one. Then show the person, in plain text:

- one line with the title, the state and how long it took
- one line per step: the worker, what it did, and ✓, ! or ○
- the question Groovy is asking, or why it is paused, with the link, if there is one
- the answer, if it has finished

If there is no job yet, say: "Say what you want and add *use Groovy*."
