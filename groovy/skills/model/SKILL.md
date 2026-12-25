---
description: Choose the model Groovy thinks with
disable-model-invocation: true
argument-hint: "[model]"
---

The person may have named a model: $ARGUMENTS

If they did, call the `choose_model` tool of the groovy connection with it. If they did not, call `list_models`, show the names with their notes, say which one is in use, and ask which one they want. Then call `choose_model`. It changes how Groovy itself thinks. The workers keep their own models.
