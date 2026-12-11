import { api, ApiError } from '#lib/api';

export type UploadKind =
	| 'artwork'
	| 'vector'
	| 'brand_asset'
	| 'personalization_list'
	| 'print_file'
	| 'product_image'
	| 'preview'
	| 'avatar';

export interface UploadedFile {
	id: string;
	kind: UploadKind;
	status: string;
	originalName: string;
	mimeType: string;
	sizeBytes: number;
	url: string | null;
}

interface UploadTicket {
	uploadId: string;
	fileId: string;
	uploadUrl: string;
	method: string;
	headers?: Record<string, string>;
}

/**
 * Трикроковий потік завантаження з контракту: квиток (`POST /uploads`), байти (`PUT uploadUrl`),
 * підтвердження (`POST /uploads/{id}/complete`). Тип вмісту перевіряє сервер за самим файлом.
 */
export async function uploadFile(file: File, kind: UploadKind): Promise<UploadedFile> {
	const mimeType = file.type || 'application/octet-stream';
	const ticket = await api<UploadTicket>('/uploads', {
		method: 'POST',
		body: JSON.stringify({ kind, filename: file.name, mimeType, sizeBytes: file.size })
	});

	const response = await fetch(ticket.uploadUrl, {
		method: ticket.method,
		headers: { 'content-type': mimeType, ...ticket.headers },
		body: file
	});
	if (!response.ok) {
		throw new ApiError(response.status, { message: 'Не вдалося передати файл на сервер' });
	}

	return api<UploadedFile>(`/uploads/${ticket.uploadId}/complete`, { method: 'POST' });
}
