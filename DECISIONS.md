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
| The request describes a Linux container with `localhost:1433`, but the available execution environment is Windows; `MSSQL_SA_PASSWORD` is absent | P01 needed no database connection. For P02, use the prompt's LocalDB connection string: the `MSSQLLocalDB` instance is installed and was started successfully | The actual environment differs from the request's description; LocalDB is available and matches the user's revised local-dev instruction |
| `AGENTS.md` and the five requested `docs/` files are missing from the checkout | Proceed using `PROMPT.md` as the source of truth, as the user explicitly instructed; do not infer missing requirements | The user authorized proceeding despite absent inputs |
| P01 requires a branch from `develop`, but no `develop` branch exists locally or remotely | Create local `develop` from the checked-out `main`, following the prompt's setup guidance, then create the P01 feature branch | No divergent integration branch is available |
| `PROMPT.md` describes PR/merge workflow, but the user's later run instructions explicitly disable PRs and GitHub auth | Do not open PRs or wait for remote merges; merge each completed prompt branch locally into `develop` with `--no-ff` | The user's later explicit workflow override applies for this run |
| LocalDB already contained an unrelated `SmsDb` schema and an applied migration | Back up it to `C:\Users\elsha\.copilot\session-state\6ae3a282-a8dc-4fa0-a3e9-b5398b36133b\files\SmsDb-before-P02.bak`, preserve it as `SmsDb_PreP02_20261219`, and create the P02 `SmsDb` using distinct physical files `SmsDb_P02.mdf` / `SmsDb_P02_log.ldf` | The existing database was verified and the user authorized a local backup and replacement; preserving it avoids data loss and avoids colliding with its attached default filenames |
| Unversioned NuGet resolution selects EF Core 11.0.1, which does not support `net10.0`; initial 10.0.1 packages also trigger security advisories | Pin the .NET 10 / EF Core 10 packages to the latest compatible 10.0.x release (10.0.16 at setup) | NuGet package metadata confirms 11.x is incompatible and the vulnerability feed reports advisories for 10.0.1 |
| The globally installed `dotnet-ef` is 11.0.0 while the project uses EF Core 10.0.16 | Use an isolated temporary `dotnet-ef` 10.0.16 executable for migrations | Keep EF CLI compatible without changing the user's global tool installation |
| SQL Server UTC default SQL expression is not prescribed | Use `GETUTCDATE()` for database defaults and initialize entity timestamps with `DateTime.UtcNow` | SQL Server's `GETUTCDATE()` supplies a server-side UTC default without embedding a generation-time timestamp |
| EF warns that required domain navigations can point to soft-deleted Student/Course rows hidden by global filters | Filter Enrollment, Attendance, and Grade reads when their related Student or Course is soft-deleted, retaining required FKs and consistent reads | Prevent navigation/query-filter inconsistencies while keeping rows and required relationships intact |
| The required decimal grade score has no database precision specified | Store `Grade.Score` as `decimal(5,2)` | This allows values from 0.00 through 100.00 with two fractional digits; this precision choice is an assumption |
| ASP.NET Core Identity's base model defaults to cascading deletes on its internal foreign keys | Override Identity and domain foreign keys to `DeleteBehavior.Restrict` | The prompt explicitly prohibits cascade delete for all relationships |
| The request requires an HTTP 403 for role denial while the locked cookie configuration also sets `AccessDeniedPath` | Keep `/Account/AccessDenied` configured and make cookie authorization denials return status 403 without redirecting; the access-denied page itself also returns 403 | The explicit 403 behavior takes precedence over the cookie handler's default redirect behavior |
| P03 requires a post-login dashboard before Admin/Doctor dashboards exist | Redirect successful sign-ins to the existing `Home/Index` dashboard until the role-specific pages are delivered | Keeps P03 end-to-end usable without implementing a later milestone early |
| P03 requires registering `ICurrentUserService`, while P04 also defines its files | Create the service interface and implementation in P03 to satisfy Identity registration; add the common-type tests in P04 | The P03 service registration is an explicit prerequisite for the service |
| The prompt allows InMemory for test integration even though the app uses SQL Server | Use a unique InMemory database per `WebApplicationFactory` instance; production remains on the configured SQL Server database | Isolates integration tests without modifying the production provider |
| Deleted-user sign-in handling is required by P06, but `Program.cs` cannot be changed after M0 | Register a custom Identity `SignInManager` in P03 and have it reject deleted users | Makes the required P06 behavior available without modifying `Program.cs` after M0 |

## 10.2 Open Questions

No blocking implementation questions remain. Gate 1 schema review is pending after P02.
