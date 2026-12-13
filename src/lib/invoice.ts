// Рахунок-фактура для банківського переказу (FR-23). Тип повторює Invoice з openapi.yaml.

export type InvoiceStatus = 'issued' | 'paid' | 'void' | 'overdue';

export interface Invoice {
	id: string;
	orderId: string;
	number: string;
	status: InvoiceStatus;
	totalMinor: number;
	currency: string;
	issuedAt: string;
	dueAt: string;
	paidAt?: string | null;
	pdfUrl?: string | null;
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
	issued: 'Очікує оплату',
	paid: 'Оплачено',
	void: 'Скасовано',
	overdue: 'Прострочено'
};

/** Шлях для `apiBlob`: PDF віддається лише авторизованому запиту, тому відкриваємо його через blob. */
export function invoicePdfPath(invoice: Pick<Invoice, 'id'>): string {
	return `/invoices/${invoice.id}/pdf`;
}

/** Відкриває PDF рахунку в новій вкладці, інакше зберігає його файлом. */
export function openPdfBlob(blob: Blob, filename = 'invoice.pdf'): void {
	const url = URL.createObjectURL(blob);
	const opened = window.open(url, '_blank');
	if (opened) {
		opened.opener = null;
	} else {
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		link.click();
	}
	// Звільняємо памʼять із запасом, щоб вкладка встигла прочитати дані.
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
