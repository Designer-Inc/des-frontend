import { describe, expect, it } from 'bun:test';
import { saveErrorMessage } from './save-errors';

describe('save error message', () => {
	it('translates canvas reasons with layer numbers from 1', () => {
		expect(
			saveErrorMessage({
				message: 'Макет не пройшов перевірку',
				details: [
					{
						field: 'canvas',
						message:
							'objects[0] is outside the print area; objects[2].text is longer than 100 characters'
					}
				]
			})
		).toBe(
			'Макет не пройшов перевірку: Шар 1 виходить за межі зони друку; Текст у шарі 3 довший за 100 символів'
		);
	});

	it('keeps the API message when reasons are unknown', () => {
		expect(
			saveErrorMessage({ message: 'Макет не пройшов перевірку', details: [{ message: 'something new' }] })
		).toBe('Макет не пройшов перевірку');
		expect(saveErrorMessage({ message: 'Редагувати можна лише чернетку' })).toBe(
			'Редагувати можна лише чернетку'
		);
	});
});
