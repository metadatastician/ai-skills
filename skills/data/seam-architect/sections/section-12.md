# Worked example: TRACE of a checkout path

Input: "Checkout calls Inventory, then a payment provider, then Fulfilment, all synchronously over REST. Fulfilment outages stop sales. Availability targets are 99.9%, 99.95% and 99.9%. The client gives up after 5 s. Payment calls use a 2 s timeout and 3 attempts."

## Trace

| Seam | Producer -> Consumer (caller -> callee) | Coupling | Basis |
|---|---|---|---|
| S1 | Checkout -> Inventory | Temporal | REPORTED |
| S2 | Checkout -> Payment provider | Temporal, third party | REPORTED |
| S3 | Checkout -> Fulfilment | Temporal | REPORTED |

Compound availability of the three dependencies: 0.999 x 0.9995 x 0.999 = 0.9975, about 22 hours per year of failed checkouts if failures are independent and targets are met (ASSUMPTION). Checkout's own failures come on top.

## Findings

1. P1. Payment retries can exceed the client's patience: 3 x 2 s is 6 s before backoff, against 5 s. The customer may see failure while a charge succeeds. (Arithmetic on REPORTED values.)
2. P1. Idempotency key on payment calls: UNKNOWN. Without one, a retry after an ambiguous timeout can charge twice.
3. P2. S3 puts a step the customer need not wait for on the request path.

## Recommendations

1. Confirm the provider's idempotency key support and send one key per order attempt. Verify: replay a request in the provider's test mode and see one charge.
2. Set a total deadline below 5 s and size attempts within it; after an unknown outcome, query status rather than assume failure.
3. Replace S3 with an outbox row written with the order, relayed to Fulfilment, which deduplicates. The dependency product becomes 0.999 x 0.9995 = 0.9985, about 13 hours per year. Cost: a relay, lag to monitor, and compensation if fulfilment later refuses.

Not assessed: security, organisation and cost lenses; no code or telemetry was available.
