# Phase 12 acceptance
Run from repository root in the local development environment:
```bash
source .venv/bin/activate
(cd backend && python -m pytest tests/test_finance_workflows.py -v --tb=short)
(cd web && npm ci && npm run build)
```
Verify fee structure, group allocation, duplicate bulk generation, installment balances, payment references, concessions, scholarship, independent refund approval, PDF and reconciliation in Accounts UI.
Late fees are estimates only, not collectible ledger entries. Refund completion records independently verified external transfers, not a gateway refund. Reconciliation matches references, not bank amounts. Existing gateway orders are restricted to unadjusted invoices. PostgreSQL concurrency and browser acceptance remain required.
