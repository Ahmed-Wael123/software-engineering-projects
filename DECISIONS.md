# Decisions and Assumptions

## 10.1 Conflicts Resolved

| Conflict | Resolution | Rationale |
| --- | --- | --- |
| `doc-2.pdf` suggests MySQL or SQLite; `PROMPT.md` locks SQL Server LocalDB | Use SQL Server and the connection string required by `PROMPT.md` | The prompt explicitly overrides PDF technology suggestions |
| `doc-1.pdf` class diagram models `Admin` as a class; `doc-2.pdf` says Admin is a role | Admin is an ASP.NET Core Identity role only; do not create an Admin entity/table | `PROMPT.md` explicitly says there is no Admin table |
| PDF diagrams use role inheritance and user fields that differ from the locked entity schema | Use the entity and role definitions in `PROMPT.md` | The prompt's locked data model supersedes diagrams |
| PDF ERD shows doctor/student profiles as optional and Course Doctor FK as NN; diagrams/text also differ on relationship cardinality | A Course has one required Doctor; each Doctor may have many Courses | This is explicitly locked in `PROMPT.md` |
| `Grade.type`/grade type is not consistently modeled in the PDFs | Use `GradeType { Midterm, Final, Practical, Quiz }` | The enum is specified in `PROMPT.md` |
| Attendance-score formula is not specified in the source requirements | Compute `(PresentCount / TotalSessions) * 100` on read; do not store it | Explicit assumption in `PROMPT.md` P11 |
| Grade uniqueness is not consistently shown in the PDFs | Enforce unique `(EnrollmentId, GradeType)` | Explicitly locked in `PROMPT.md` |
| Identity password policy differs from unspecified PDF details | Require 8+ characters, digit, lowercase, uppercase, and non-alphanumeric | Locked Identity settings in `PROMPT.md` |
| Identity lockout settings are unspecified by the PDFs | Lock after 5 failed attempts for 5 minutes | Locked Identity settings in `PROMPT.md` |
| Cookie and email-confirmation behavior are unspecified by the PDFs | Use the cookie settings in `PROMPT.md`; do not require confirmed email | Locked Identity settings in `PROMPT.md` |
| Seed credentials and profile/course seed data are not prescribed in the PDFs | Use only the seed data and credentials specified in `PROMPT.md` | Explicit seed requirements in `PROMPT.md` |
| Repository `README.md` says changes belong inside a team folder; `PROMPT.md` requires a root-level `Sms.sln`, `src/`, `tests/`, and `DECISIONS.md` | Follow the root-level structure and scope in `PROMPT.md` | The user-designated master prompt is the single source of truth |
| The request describes a Linux container with `localhost:1433`, but the available execution environment is Windows; `MSSQL_SA_PASSWORD` is absent | Do not claim or configure the containerized SQL Server adjustment. P01 requires no database connection; revisit before database work and record the actual setup then | The actual environment and available env vars take precedence over the request's description of the environment |
| P01 requires a branch from `develop`, but no `develop` branch exists locally or remotely | Create local `develop` from the checked-out `main`, following the prompt's setup guidance, then create the P01 feature branch | No divergent integration branch is available |
| The prompt requires opening a PR, but GitHub CLI is not authenticated | Complete the local P01 work on the requested branch; do not claim a PR was opened. PR creation remains blocked until GitHub authentication is available | `gh auth status` reports no authenticated GitHub host |
| Unversioned NuGet resolution selects EF Core 11.0.1, which does not support `net10.0`; initial 10.0.1 packages also trigger security advisories | Pin the .NET 10 / EF Core 10 packages to the latest compatible 10.0.x release (10.0.16 at setup) | NuGet package metadata confirms 11.x is incompatible and the vulnerability feed reports advisories for 10.0.1 |

## 10.2 Open Questions

1. The required `AGENTS.md` and `docs/` inputs (`MILESTONES.md`, `EXECUTION-YOURS.md`, `DEFINITION-OF-DONE.md`, `GITHUB-WORKFLOW.md`, and `HANDOFF-TEAM.md`) are not present in the checkout. For P01, use the matching specification embedded in `PROMPT.md`; obtain these source files before work that needs their additional details.
2. The requested Linux SQL Server container/password are unavailable in this Windows environment. Confirm the supported SQL Server connection setup before P02 database migration work.
3. GitHub authentication is unavailable, so the required P01 pull request cannot currently be opened.
