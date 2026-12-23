import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class FacturMintApi implements ICredentialType {
	name = 'facturMintApi';
	displayName = 'FacturMint API';
	documentationUrl = 'https://facturmint.com/api-docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key (Optional for Free Tools)',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'fm_live_...',
			description:
				'Required for Convert (PDF/XML generation) on paid API plans. Leave empty for free unlimited Validate, Extract, and Check Draft operations.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.facturmint.com',
			description: 'FacturMint EU API base URL (Frankfurt, RAM-only processing).',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '={{$credentials.apiKey ? "Bearer " + $credentials.apiKey : undefined}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl || "https://api.facturmint.com"}}',
			url: '/api/v1/health',
			method: 'GET',
		},
	};
}
