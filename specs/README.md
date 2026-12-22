# Specs

Spec-driven development workspace. Each numbered directory holds one feature spec:

```
specs/
  001-user-auth/
    spec.md    — what and why (requirements, acceptance criteria)
    plan.md    — how (technical approach)
    tasks.md   — ordered, verifiable task list
```

Create a new spec with `gfn spec new <name>`, or automatically when running
`gfn feature start <name>`.

Workflow: **spec → plan → tasks → implement on a feature branch → finish**.
