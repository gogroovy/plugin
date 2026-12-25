---
description: Stop the job Groovy is working on
disable-model-invocation: true
---

Call the `check_job` tool of the groovy connection without a job id. If a job is still going, say its title and ask the person if they are sure. When they say yes, call `stop_job`. What the workers already changed stays in the folder.
