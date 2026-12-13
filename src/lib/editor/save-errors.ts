// The backend explains a rejected canvas in English (validateCanvas in
// des-backend). Turn the known reasons into Ukrainian text with layer numbers.

interface ErrorLike {
	message: string;
	details?: Array<{ field?: string; message: string }>;
}

const RULES: Array<[RegExp, (layer: number) => string]> = [
	[/^objects\[(\d+)\] is outside the print area$/, (n) => `Шар ${n} виходить за межі зони друку`],
	[/^objects\[(\d+)\]\.text is longer than 100 characters$/, (n) => `Текст у шарі ${n} довший за 100 символів`],
	[/^objects\[(\d+)\]\.text is empty$/, (n) => `Текст у шарі ${n} порожній`],
	[/^objects\[(\d+)\]\.fontFamily is not allowed$/, (n) => `Шрифт у шарі ${n} не підтримується`],
	[/^objects\[(\d+)\]\.fileId is required for images$/, (n) => `Зображення в шарі ${n} не завантажене`]
];

const WHOLE: Record<string, string> = {
	'canvas needs at least one object': 'Додайте хоча б один об’єкт на макет',
	'canvas supports at most 20 objects': 'На макеті може бути не більше 20 об’єктів'
};

function translate(reason: string): string | null {
	const text = reason.trim();
	if (WHOLE[text]) return WHOLE[text];
	for (const [pattern, render] of RULES) {
		const match = pattern.exec(text);
		// Layers are listed from 1 in the panel; the API counts from 0.
		if (match) return render(Number(match[1]) + 1);
	}
	return null;
}

/** Message for a failed save: the API text plus translated canvas reasons. */
export function saveErrorMessage(error: ErrorLike): string {
	const reasons = (error.details ?? [])
		.flatMap((detail) => detail.message.split(';'))
		.map(translate)
		.filter((reason): reason is string => reason !== null);
	const unique = [...new Set(reasons)];
	return unique.length > 0 ? `${error.message}: ${unique.join('; ')}` : error.message;
}
