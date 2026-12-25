# Stage 6 — publisher network administration

The WORKHUB admin workspace now includes a Publisher network operations view.

## Capabilities
- Load approved publisher applications and approved, funded campaigns eligible for publisher placements.
- Create pending publisher placements with HTTPS landing URLs. Tracking tokens are returned once and must be stored securely by the operator.
- Approve placements independently from campaign launch.
- Review pending conversion events and record confirmed/rejected outcomes, with reversals for previously confirmed events and an audit note.
- Create campaign launch-control records, record finance reservation evidence, and request launch approval from a second administrator.
- Pause or close launch controls.
- Run read-only publisher performance reports with optional inclusive click-date filters.

## Important boundaries
- Creating a placement does not activate traffic.
- Approving a placement does not bypass the live launch-control gate.
- The reservation evidence form records a human attestation only. It does not independently verify a bank or provider balance and does not move or reserve funds.
- Launch approval is blocked unless a different administrator recorded reservation evidence, the campaign remains approved and funded, and at least one placement is approved.
- Confirmed conversion values remain reporting metrics only. No publisher payable, member wallet credit, settlement or withdrawal is generated.

The UI does not modify existing member balances, withdrawals, PalPluss settings or the unrelated AUREVEX and VAULT BREAK projects.
