# Bill Accuracy Fixtures (`src/lib/fixtures/`)

This folder holds anonymised real DISCO bills (never fabricated data) to verify the deterministic NEPRA S.R.O. 279(I)/2026 tariff engine against printed bills before launch.

## How to Add an Anonymised Real Bill Fixture
1. Strip all personal details (name, address, full CNIC, consumer account ID). Keep only billing parameters.
2. Save a `.json` file in this directory with the shape:
   ```json
   {
     "id": "lesco-nov-2026-01",
     "disco": "LESCO",
     "billMonth": "2026-11",
     "units": 245,
     "category": "unprotected",
     "sanctionedLoadKw": 2,
     "phase": "single",
     "isFiler": true,
     "printedTotal": 12345
   }
   ```
3. Run `npm test`. `accuracy.test.ts` loads every `.json` fixture in this folder and asserts:
   `|calculateBill(fixture).total - fixture.printedTotal| <= Rs 5`
   (excluding arrears/LPS/one-off adjustments).
