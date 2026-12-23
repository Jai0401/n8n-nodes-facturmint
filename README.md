# n8n-nodes-facturmint

Official community node and ready-to-import workflows for validating, extracting, checking, and generating **EU B2B e-invoices** inside **n8n** using [FacturMint](https://facturmint.com)'s zero-retention RAM-only API (hosted in Frankfurt, EU).

Supports all 4 major European B2B e-invoicing standards:
- **ZUGFeRD 2.5** (EN 16931, PDF/A-3)
- **Factur-X 1.09** (EN 16931, PDF/A-3)
- **XRechnung 3.0** (CII & UBL 2.1 XML)
- **Peppol BIS Billing 3.0** (UBL 2.1 XML)

## Why EU Agencies & Teams Use This
- **Zero file retention:** Documents are processed in RAM only and discarded immediately after the response.
- **3 free operations (no API key required):** Unlimited `Validate`, `Extract From PDF`, and `Check Draft JSON` across **40 EN 16931 / KoSIT / FR / Peppol rules** in English, German, and French.
- **2026-2027 EU mandate ready:** Catch `BR-CO-15` (1-cent Stripe tax-inclusive rounding), `BR-DE-6` (mandatory seller phone `BT-42`), `SIREN 0002` vs `SIRET 0009`, and `PEPPOL-EN16931-R008` empty tags automatically.

## Option 1: Import Ready-Made Workflows (No Install Needed)

Both blueprints use standard built-in n8n nodes (`Webhook`, `Code`, `HTTP Request`, `IF`), so you can import them into any n8n instance in 30 seconds:

1. [`workflows/validate-incoming-einvoices.json`](workflows/validate-incoming-einvoices.json): Receive supplier PDFs/XMLs via Webhook, validate free via `POST https://api.facturmint.com/api/v1/validate` (no API key), and branch into `Compliant` vs `Rejected Issues`.
2. [`workflows/stripe-invoice-to-zugferd-25.json`](workflows/stripe-invoice-to-zugferd-25.json): Receive Stripe `invoice.finalized` webhooks, apply integer-cent `BR-CO-15`-safe normalization, and call `POST https://api.facturmint.com/api/v1/convert` (`FACTURMINT_API_KEY` env var).

In n8n: **Workflows -> Add workflow -> Import from File**, pick either JSON, and adjust your sender/company fields.

## Option 2: Install the Community Node

In self-hosted n8n: **Settings -> Community Nodes -> Install** and enter:

```text
n8n-nodes-facturmint
```

*(Note: After `npm publish`, this installs directly from npm. You can also build locally with `npm install && npm run build`.)*

### Available Operations
| Operation | Endpoint | API Key Required? | Languages |
|---|---|---|---|
| **Validate Document** | `POST /api/v1/validate` | No (free, unlimited) | EN, DE, FR |
| **Extract From PDF** | `POST /api/v1/extract` | No (free) | EN, DE, FR |
| **Check Draft JSON** | `POST /api/v1/check-draft` | No (free) | EN, DE, FR |
| **Convert to E-Invoice** | `POST /api/v1/convert` | Yes (`fm_live_...`) | EN, DE, FR |

## Local Build & Tests

```bash
npm install
npm run build
npm test
```

## Related Open-Source Tools
- **MCP Server (Claude, Cursor, VS Code):** https://github.com/Jai0401/facturmint-mcp
- **Stripe to ZUGFeRD 2.5 Starter (Node + Python):** https://github.com/Jai0401/stripe-to-zugferd
- **API Docs & Guides:** https://facturmint.com/api-docs

## Custom Agency & White-Label Integrations
Building automated invoicing or ERP compliance pipelines for German, French, or Belgian clients? Reach out at `jaimin@facturmint.com` for custom e-invoicing workflows, white-label connectors, or agency partner credits.

## License
MIT License. See [LICENSE](LICENSE).
