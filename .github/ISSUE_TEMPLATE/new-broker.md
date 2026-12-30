---
name: New broker format
about: Request built-in recognition for a broker CSV or XLSX trade export
title: '[Broker] '
labels: enhancement
---

> **Privacy reminder — read before posting:**
> Do **not** attach real broker exports, real trades, real balances, or account numbers.
> Share **only** the exact column header row and 2–3 **completely invented** example rows.

## Broker details

- **Broker name:**
- **Country / default currency:**
- **File format:** CSV / TSV / XLSX
- **Separator & encoding (if CSV):** e.g. `;` or `,`, UTF-8 / UTF-16

## Anonymized header + invented sample rows

Replace every real date, share count, price, ticker, ISIN, and ID with made-up values (keep column order, date format, decimal separator, and action words like Buy/Sell intact):

```csv
Date,Action,Ticker,ISIN,Quantity,Price,Currency,Fee
2026-01-15,Buy,AAPL,US0378331005,10,200.00,USD,1.00
2026-03-20,Sell,AAPL,US0378331005,4,215.50,USD,1.00
```

## Notes

Any quirks such as stock splits, dividends, multi-currency trades, or localized action names:
