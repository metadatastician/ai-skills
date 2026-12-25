# Seam health scoring rubric

A score is a ranking aid, not a measurement. Show the breakdown.

| Dimension | Points | Full marks require |
|---|---|---|
| Contract | 20 | Explicit, versioned, compatibility checked in CI |
| Resilience | 25 | Timeouts, safe retries, idempotency and failure isolation appropriate to the seam |
| Observability | 20 | Metrics, logs and traces correlated across the seam, with alerts that reach an owner |
| Security | 20 | Authentication, authorisation, transport protection and input validation matching the trust level |
| Data consistency | 10 | Stated guarantee, plus deduplication or compensation where needed |
| Ownership | 5 | One named owner per side and for the contract |

A control that does not apply earns its points; say why it does not apply. UNKNOWN earns nothing and is totalled separately: report as, for example, "45/100, 30 points unverified".

Bands: 80-100 sound; 50-79 needs work; below 50 at risk. Whatever the total, an unauthenticated trust boundary, plaintext sensitive data, or possible duplicate money or data loss on a critical path is Priority 1.
