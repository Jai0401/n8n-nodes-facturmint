import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

const DEFAULT_BASE_URL = 'https://api.facturmint.com';

export class FacturMint implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FacturMint',
		name: 'facturMint',
		icon: 'file:facturmint.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Validate, extract, check, and generate EU B2B e-invoices (ZUGFeRD 2.5, Factur-X 1.09, XRechnung 3.0, Peppol BIS 3.0) in RAM.',
		defaults: {
			name: 'FacturMint',
		},
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'facturMintApi',
				required: false,
			},
		],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Validate Document (Free)',
						value: 'validate',
						description:
							'Validate a PDF (ZUGFeRD/Factur-X) or XML (XRechnung/CII/UBL) against 40 EN 16931, KoSIT, FR, and Peppol rules',
						action: 'Validate an EU e-invoice document',
					},
					{
						name: 'Extract From PDF (Free)',
						value: 'extract',
						description: 'Extract structured EN 16931 invoice JSON from a plain PDF without consuming credits',
						action: 'Extract invoice data from a PDF',
					},
					{
						name: 'Check Draft JSON (Free)',
						value: 'checkDraft',
						description: 'Run EN 16931 / XRechnung readiness checks on draft invoice JSON',
						action: 'Check draft invoice JSON readiness',
					},
					{
						name: 'Convert to E-Invoice',
						value: 'convert',
						description:
							'Generate an XSD-verified ZUGFeRD 2.5, Factur-X 1.09, XRechnung 3.0, or Peppol BIS 3.0 file from invoice JSON (and optional base PDF)',
						action: 'Convert invoice JSON to a compliant e-invoice',
					},
				],
				default: 'validate',
			},
			{
				displayName: 'Binary Property',
				name: 'binaryPropertyName',
				type: 'string',
				default: 'data',
				required: true,
				displayOptions: {
					show: {
						operation: ['validate', 'extract'],
					},
				},
				description: 'Name of the binary property containing the PDF or XML file.',
			},
			{
				displayName: 'Invoice JSON',
				name: 'invoiceJson',
				type: 'json',
				default: '{}',
				required: true,
				displayOptions: {
					show: {
						operation: ['checkDraft', 'convert'],
					},
				},
				description: 'FacturMint InvoiceData JSON object.',
			},
			{
				displayName: 'Output Format',
				name: 'outputFormat',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['checkDraft', 'convert'],
					},
				},
				options: [
					{ name: 'ZUGFeRD 2.5 (EN 16931 PDF/A-3)', value: 'zugferd_en16931' },
					{ name: 'Factur-X 1.09 (EN 16931 PDF/A-3)', value: 'facturx_en16931' },
					{ name: 'XRechnung 3.0 (CII XML)', value: 'xrechnung_cii' },
					{ name: 'XRechnung 3.0 (UBL 2.1 XML)', value: 'xrechnung_ubl' },
					{ name: 'Peppol BIS Billing 3.0 (UBL 2.1 XML)', value: 'peppol_bis_3' },
				],
				default: 'zugferd_en16931',
				description: 'Target EU e-invoice standard.',
			},
			{
				displayName: 'Attach Base PDF (Optional)',
				name: 'attachBasePdf',
				type: 'boolean',
				default: false,
				displayOptions: {
					show: {
						operation: ['convert'],
					},
				},
				description: 'Whether to embed the generated XML inside an existing visual PDF.',
			},
			{
				displayName: 'Base PDF Binary Property',
				name: 'basePdfBinaryProperty',
				type: 'string',
				default: 'data',
				displayOptions: {
					show: {
						operation: ['convert'],
						attachBasePdf: [true],
					},
				},
				description: 'Binary property holding the visual PDF to wrap as PDF/A-3.',
			},
			{
				displayName: 'Response Mode',
				name: 'responseMode',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['convert'],
					},
				},
				options: [
					{ name: 'Binary File', value: 'binary' },
					{ name: 'JSON (Includes Base64 + XML + Audit)', value: 'json' },
				],
				default: 'binary',
				description: 'Return either a downloadable binary file or JSON with audit metadata.',
			},
			{
				displayName: 'Language',
				name: 'lang',
				type: 'options',
				options: [
					{ name: 'English', value: 'en' },
					{ name: 'Deutsch', value: 'de' },
					{ name: 'Français', value: 'fr' },
				],
				default: 'en',
				description: 'Language for validation error messages and fix hints.',
			},
			{
				displayName: 'Base URL Override',
				name: 'baseUrlOverride',
				type: 'string',
				default: '',
				description:
					'Optional API base URL override when no credential is attached (defaults to https://api.facturmint.com).',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		let apiKey = '';
		let credBaseUrl = '';
		try {
			const credentials = await this.getCredentials('facturMintApi');
			apiKey = String(credentials?.apiKey ?? '').trim();
			credBaseUrl = String(credentials?.baseUrl ?? '').trim();
		} catch {
			// Credentials are optional for free endpoints (validate, extract, checkDraft).
		}

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				const lang = this.getNodeParameter('lang', i, 'en') as string;
				const overrideUrl = String(this.getNodeParameter('baseUrlOverride', i, '') || '').trim();
				const baseUrl = (overrideUrl || credBaseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
				const authHeaders: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};

				if (operation === 'validate' || operation === 'extract') {
					const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
					const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
					const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);
					const fileName = binaryData.fileName || (operation === 'extract' ? 'invoice.pdf' : 'invoice.xml');
					const mimeType =
						binaryData.mimeType ||
						(fileName.toLowerCase().endsWith('.xml') ? 'application/xml' : 'application/pdf');

					const form = new FormData();
					form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), fileName);
					form.append('lang', lang);

					const res = await fetch(`${baseUrl}/api/v1/${operation}`, {
						method: 'POST',
						headers: authHeaders,
						body: form,
					});
					const text = await res.text();
					if (!res.ok) {
						throw new NodeOperationError(this.getNode(), `FacturMint API error (${res.status}): ${text}`, {
							itemIndex: i,
						});
					}
					returnData.push({ json: JSON.parse(text) as IDataObject, pairedItem: { item: i } });
				} else if (operation === 'checkDraft') {
					const rawJson = this.getNodeParameter('invoiceJson', i);
					const outputFormat = this.getNodeParameter('outputFormat', i) as string;
					const invoiceObj = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;

					const res = await fetch(`${baseUrl}/api/v1/check-draft`, {
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
							...authHeaders,
						},
						body: JSON.stringify({
							invoice: invoiceObj,
							output_format: outputFormat,
							lang,
						}),
					});
					const text = await res.text();
					if (!res.ok) {
						throw new NodeOperationError(this.getNode(), `FacturMint API error (${res.status}): ${text}`, {
							itemIndex: i,
						});
					}
					returnData.push({ json: JSON.parse(text) as IDataObject, pairedItem: { item: i } });
				} else if (operation === 'convert') {
					const rawJson = this.getNodeParameter('invoiceJson', i);
					const outputFormat = this.getNodeParameter('outputFormat', i) as string;
					const attachBasePdf = this.getNodeParameter('attachBasePdf', i, false) as boolean;
					const responseMode = this.getNodeParameter('responseMode', i, 'binary') as string;
					const invoiceObj = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;

					let res: Response;
					if (attachBasePdf) {
						const basePdfProp = this.getNodeParameter('basePdfBinaryProperty', i, 'data') as string;
						const basePdfMeta = this.helpers.assertBinaryData(i, basePdfProp);
						const basePdfBuf = await this.helpers.getBinaryDataBuffer(i, basePdfProp);

						const form = new FormData();
						form.append('invoice_json', JSON.stringify(invoiceObj));
						form.append('output_format', outputFormat);
						form.append('lang', lang);
						form.append('response_mode', responseMode);
						form.append(
							'base_pdf',
							new Blob([new Uint8Array(basePdfBuf)], { type: basePdfMeta.mimeType || 'application/pdf' }),
							basePdfMeta.fileName || 'base.pdf',
						);

						res = await fetch(`${baseUrl}/api/v1/convert`, {
							method: 'POST',
							headers: authHeaders,
							body: form,
						});
					} else {
						res = await fetch(`${baseUrl}/api/v1/convert`, {
							method: 'POST',
							headers: {
								'Content-Type': 'application/json',
								...authHeaders,
							},
							body: JSON.stringify({
								invoice: invoiceObj,
								output_format: outputFormat,
								lang,
								response_mode: responseMode,
							}),
						});
					}

					if (!res.ok) {
						const errText = await res.text();
						throw new NodeOperationError(this.getNode(), `FacturMint API error (${res.status}): ${errText}`, {
							itemIndex: i,
						});
					}

					if (responseMode === 'json') {
						const data = (await res.json()) as IDataObject;
						returnData.push({ json: data, pairedItem: { item: i } });
					} else {
						const arrayBuf = await res.arrayBuffer();
						const contentDisposition = res.headers.get('content-disposition') || '';
						const fnMatch = contentDisposition.match(/filename="([^"]+)"/i);
						const fileName = fnMatch
							? fnMatch[1]
							: outputFormat.includes('xml') || outputFormat.includes('xrechnung') || outputFormat.includes('peppol')
								? 'einvoice.xml'
								: 'einvoice.pdf';
						const mimeType = res.headers.get('content-type') || 'application/octet-stream';
						const binary = await this.helpers.prepareBinaryData(Buffer.from(arrayBuf), fileName, mimeType);
						returnData.push({
							json: {
								filename: fileName,
								output_format: res.headers.get('x-facturmint-format') || outputFormat,
								valid: res.headers.get('x-facturmint-valid') === 'true',
								checks: res.headers.get('x-facturmint-checks') || '',
								credit_refunded: res.headers.get('x-facturmint-credit-refunded') === 'true',
							},
							binary: { data: binary },
							pairedItem: { item: i },
						});
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unsupported operation: ${operation}`, {
						itemIndex: i,
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: error instanceof Error ? error.message : String(error) },
						pairedItem: { item: i },
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}
