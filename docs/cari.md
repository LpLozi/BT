# Cari

Independent commission ledger in BT's Cari tab. Search seller, buyer or deal and edit the selected deal in place. Lists never display amounts or financial totals. Data remains under `data.cari`; it does not create budget transactions, client records, reports, obligations or notifications.

Each deal has sale value, commission value (entered as a fixed sum or sale percentage), payment mode and participants. Participant weights are percentages of the commission, not the sale price. Amounts are integer kurus; receipts store their allocation snapshot. New weights apply only to new receipts. Customer payments, commission receipts and partner payouts are separate events.

Collection mode accrues commission on customer payments and cleared cheques. Manual mode uses dated entitlement events for contract, due-date and progress-based agreements. Future entitlement events are excluded from today's due balance. Cheque delivery alone never counts as collection. Corrections and reversals remain in the ledger. Negative outstanding balances are retained to expose advances and overpayments.

The existing BT persistence remains device-local. No cloud synchronization or authentication server is introduced. The existing optional PIN encryption and backups include Cari. Older backups without Cari preserve the current Cari state. The source repository contains no customer records. This is logical separation, not a separate security boundary from other BT code on the same origin.

Validation: `node --test tests/*.test.mjs` and `npm run build`. CI runs on Cari branches and pull requests as well as main.
