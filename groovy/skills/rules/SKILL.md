---
description: See, add or remove the rules Groovy follows
disable-model-invocation: true
argument-hint: "[a new rule]"
---

The person may have written a new rule: $ARGUMENTS

If they did, save it word for word with the `save_rule` tool of the groovy connection. If they did not, call `list_rules`, show the rules, and ask whether they want to add or remove one. Use `save_rule` or `remove_rule` for that. Never write a rule the person did not ask for.

Rules for this project only go in a file called `GROOVY.md` in the folder.
