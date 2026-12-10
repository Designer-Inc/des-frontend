// Реквізити компанії для рахунків (FR-23, FR-26). Межі повторюють CompanyProfileInput
// у openapi.yaml і zod-схему бекенду; остаточну перевірку все одно робить сервер.

export interface CompanyProfile {
	userId: string;
	companyName: string;
	legalName: string;
	taxId: string;
	iban: string;
	bankName: string;
	legalAddress: string;
	contactName: string;
	contactPhone: string;
	contactEmail: string;
	isVerified: boolean;
	updatedAt?: string;
}

export type CompanyInput = Omit<CompanyProfile, 'userId' | 'isVerified' | 'updatedAt'>;
export type CompanyField = keyof CompanyInput;

export const COMPANY_FIELDS: { key: CompanyField; label: string; hint?: string; span?: boolean }[] = [
	{ key: 'companyName', label: 'Назва компанії' },
	{ key: 'legalName', label: 'Юридична назва', hint: 'Як у виписці з реєстру, наприклад ТОВ «Приклад»' },
	{ key: 'taxId', label: 'ЄДРПОУ / ІПН', hint: '8–12 символів' },
	{ key: 'iban', label: 'IBAN', hint: 'Пробіли можна: ми приберемо їх самі' },
	{ key: 'bankName', label: 'Банк' },
	{ key: 'legalAddress', label: 'Юридична адреса', span: true },
	{ key: 'contactName', label: 'Контактна особа' },
	{ key: 'contactPhone', label: 'Телефон' },
	{ key: 'contactEmail', label: 'Email для рахунків' }
];

export function emptyCompany(): CompanyInput {
	return {
		companyName: '',
		legalName: '',
		taxId: '',
		iban: '',
		bankName: '',
		legalAddress: '',
		contactName: '',
		contactPhone: '',
		contactEmail: ''
	};
}

export function companyToDraft(profile: CompanyProfile): CompanyInput {
	return {
		companyName: profile.companyName,
		legalName: profile.legalName,
		taxId: profile.taxId,
		iban: profile.iban,
		bankName: profile.bankName,
		legalAddress: profile.legalAddress,
		contactName: profile.contactName,
		contactPhone: profile.contactPhone,
		contactEmail: profile.contactEmail
	};
}

export function normalizeIban(value: string): string {
	return value.replace(/\s+/g, '').toUpperCase();
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LIMITS: Record<CompanyField, [number, number]> = {
	companyName: [2, 200],
	legalName: [2, 200],
	taxId: [8, 12],
	iban: [15, 34],
	bankName: [2, 200],
	legalAddress: [5, 300],
	contactName: [2, 120],
	contactPhone: [10, 20],
	contactEmail: [1, 254]
};

/** Повертає нормалізовані значення й помилки за полями (порожній обʼєкт, якщо все гаразд). */
export function validateCompany(draft: CompanyInput): {
	input: CompanyInput;
	errors: Partial<Record<CompanyField, string>>;
} {
	const input: CompanyInput = { ...draft };
	const errors: Partial<Record<CompanyField, string>> = {};

	for (const key of Object.keys(LIMITS) as CompanyField[]) {
		const value = key === 'iban' ? normalizeIban(draft[key]) : draft[key].trim();
		input[key] = value;
		const [min, max] = LIMITS[key];
		if (value.length === 0) errors[key] = 'Обовʼязкове поле';
		else if (value.length < min) errors[key] = `Мінімум ${min} символів`;
		else if (value.length > max) errors[key] = `Максимум ${max} символів`;
	}

	if (!errors.contactEmail && !EMAIL.test(input.contactEmail)) {
		errors.contactEmail = 'Некоректний email';
	}
	return { input, errors };
}
