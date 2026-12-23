import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = process.cwd();

test('compiled dist exports FacturMint node and credentials cleanly', () => {
  const { FacturMint } = require(path.join(root, 'dist/nodes/FacturMint/FacturMint.node.js'));
  const { FacturMintApi } = require(path.join(root, 'dist/credentials/FacturMintApi.credentials.js'));

  const node = new FacturMint();
  assert.equal(node.description.name, 'facturMint');
  assert.equal(node.description.displayName, 'FacturMint');
  assert.ok(node.description.properties.some((p) => p.name === 'operation'));

  const opProp = node.description.properties.find((p) => p.name === 'operation');
  const values = opProp.options.map((o) => o.value);
  assert.deepEqual(values, ['validate', 'extract', 'checkDraft', 'convert']);

  const creds = new FacturMintApi();
  assert.equal(creds.name, 'facturMintApi');
  assert.equal(creds.test.request.url, '/api/v1/health');
  assert.ok(fs.existsSync(path.join(root, 'dist/nodes/FacturMint/facturmint.svg')));
});

test('both importable n8n workflow blueprints parse with valid nodes and connections', () => {
  for (const name of ['stripe-invoice-to-zugferd-25.json', 'validate-incoming-einvoices.json']) {
    const raw = fs.readFileSync(path.join(root, 'workflows', name), 'utf8');
    assert.equal(raw.includes('\u2014'), false, `${name} must not contain em dashes`);
    const wf = JSON.parse(raw);
    assert.ok(Array.isArray(wf.nodes) && wf.nodes.length >= 3, `${name} needs >=3 nodes`);
    assert.ok(wf.connections && typeof wf.connections === 'object', `${name} needs connections`);
    const nodeNames = new Set(wf.nodes.map((n) => n.name));
    for (const [src, cfg] of Object.entries(wf.connections)) {
      assert.ok(nodeNames.has(src), `${name}: missing source node ${src}`);
      for (const branch of cfg.main || []) {
        for (const edge of branch) {
          assert.ok(nodeNames.has(edge.node), `${name}: missing target node ${edge.node}`);
        }
      }
    }
  }
});

test('live FacturMint API health and rules endpoints respond (40 rules)', async () => {
  const healthRes = await fetch('https://api.facturmint.com/api/v1/health');
  assert.equal(healthRes.status, 200);
  const rulesRes = await fetch('https://api.facturmint.com/api/v1/rules');
  assert.equal(rulesRes.status, 200);
  const rulesJson = await rulesRes.json();
  const count = Array.isArray(rulesJson) ? rulesJson.length : (rulesJson.rules || []).length;
  assert.ok(count >= 40, `Expected >=40 rules, got ${count}`);
});

test('live POST /api/v1/validate accepts XML and returns structured report', async () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>TEST-N8N-1</cbc:ID>
</Invoice>`;
  const form = new FormData();
  form.append('file', new Blob([sampleXml], { type: 'application/xml' }), 'sample.xml');
  form.append('lang', 'en');
  const res = await fetch('https://api.facturmint.com/api/v1/validate', {
    method: 'POST',
    body: form,
  });
  assert.equal(res.status, 200);
  const report = await res.json();
  assert.equal(typeof report.valid, 'boolean');
  assert.equal(typeof report.checks_total, 'number');
  assert.ok(report.checks_total >= 1);
});
