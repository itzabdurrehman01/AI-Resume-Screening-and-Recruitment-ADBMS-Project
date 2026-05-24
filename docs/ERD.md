# Entity Relationship Diagram

## Entities & Relationships

```
┌─────────┐       ┌─────────────┐       ┌──────────────┐
│  roles  │───1:N─│    users    │───1:1─│  candidates  │
└─────────┘       └─────────────┘       └──────┬───────┘
                                               │
                    ┌──────────────────────────┼──────────────────────────┐
                    │                          │                          │
               ┌────▼────┐              ┌──────▼──────┐            ┌──────▼──────┐
               │ resumes │              │  education  │            │ experience  │
               └─────────┘              └─────────────┘            └─────────────┘
                    │
                    │ M:N via candidate_skills
               ┌────▼────┐
               │ skills  │
               └─────────┘

┌─────────┐       ┌──────────────┐       ┌─────────────────┐
│  users  │───1:N─│     jobs     │───1:N─│  applications   │
│  (HR)   │       └──────┬───────┘       └────────┬────────┘
└─────────┘              │ M:N                     │ 1:1
                    ┌────▼────┐              ┌──────▼──────────┐
                    │job_skills│              │candidate_scores │
                    └─────────┘              └─────────────────┘

┌───────────────┐    ┌────────────────┐
│ notifications │    │   audit_logs   │
└───────────────┘    └────────────────┘
```

## Normalization (3NF)

| Table | 3NF Compliance |
|-------|----------------|
| users | Role stored via FK to roles (no transitive dependency) |
| candidates | Profile separated from auth credentials |
| skills | Atomic skill names, M:N via junction table |
| applications | One row per candidate-job pair (unique constraint) |
| candidate_scores | Score data separated from application metadata |

## Cardinality

- users → candidates: **1:1**
- users (HR) → jobs: **1:N**
- jobs → applications: **1:N**
- candidates → applications: **1:N**
- candidates ↔ skills: **M:N**
- applications → candidate_scores: **1:1**
