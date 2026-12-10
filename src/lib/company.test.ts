import { describe, expect, test } from 'bun:test';
import { emptyCompany, normalizeIban, validateCompany } from './company';

const valid = {
	companyName: 'Приклад',
	legalName: 'ТОВ «Приклад»',
	taxId: '12345678',
	iban: 'ua21 3223 1300 0002 6007 2335 6600 1',
	bankName: 'Банк',
	legalAddress: 'Київ, вул. Хрещатик, 1',
	contactName: 'Олена',
	contactPhone: '+380501234567',
	contactEmail: 'a@example.com'
};

describe('validateCompany', () => {
	test('normalizes IBAN and trims values', () => {
		const { input, errors } = validateCompany({ ...valid, companyName: '  Приклад  ' });
		expect(errors).toEqual({});
		expect(input.iban).toBe('UA213223130000026007233566001');
		expect(input.companyName).toBe('Приклад');
	});

	test('reports every empty field', () => {
		const { errors } = validateCompany(emptyCompany());
		expect(Object.keys(errors)).toHaveLength(9);
	});

	test('checks length limits and email', () => {
		const { errors } = validateCompany({ ...valid, taxId: '123', iban: 'UA12', contactEmail: 'nope' });
		expect(errors.taxId).toBe('Мінімум 8 символів');
		expect(errors.iban).toBe('Мінімум 15 символів');
		expect(errors.contactEmail).toBe('Некоректний email');
	});
});

test('normalizeIban', () => {
	expect(normalizeIban(' ua 12 ')).toBe('UA12');
});
