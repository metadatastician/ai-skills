# Hidden seam hunt

Search for coupling that the diagram leaves out. Treat each hit as a lead to confirm, not a finding.

| Look for | Where |
|---|---|
| Outbound calls | HTTP, gRPC and SDK client construction; URL, HOST, ENDPOINT and DSN environment variables |
| Shared data | Connection strings, schema or table names used by more than one service; cross-schema grants, views, triggers, stored procedures |
| Messaging | Topic and queue names, publishers with no known subscriber, subscribers with no known publisher |
| Time | Cron and scheduler definitions, batch jobs, polling loops, job A assuming job B has finished |
| Files and objects | Buckets, shares, SFTP drops, export and import folders |
| Caches and flags | Shared cache key prefixes, shared feature flags and configuration stores |
| Libraries | Shared packages carrying schemas or business rules |
| Infrastructure | Infrastructure-as-code, network policies, egress rules, DNS records, IAM principals used by several services |
| Humans | Runbook manual steps, spreadsheets emailed between teams, admin scripts |

Where available, compare with runtime evidence (traces, flow logs, database session users): code shows what may be called, telemetry shows what is.
