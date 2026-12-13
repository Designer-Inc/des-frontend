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
 * Браузер не завжди знає MIME для .ai/.eps: тоді підставляємо PostScript,
 * а сервер усе одно перевірить вміст за сигнатурою.
 */
function uploadMime(file: File): string {
	if (file.type) return file.type;
	const extension = file.name.toLowerCase().split('.').pop();
	if (extension === 'ai' || extension === 'eps') return 'application/postscript';
	if (extension === 'pdf') return 'application/pdf';
	return 'application/octet-stream';
}

/**
 * Трикроковий потік завантаження з контракту: квиток (`POST /uploads`), байти (`PUT uploadUrl`),
 * підтвердження (`POST /uploads/{id}/complete`). Тип вмісту перевіряє сервер за самим файлом.
 */
export async function uploadFile(file: File, kind: UploadKind): Promise<UploadedFile> {
	const mimeType = uploadMime(file);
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
