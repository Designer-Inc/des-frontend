// Festive season: 1 December to 14 January (Old New Year) in Kyiv time.
// PUBLIC_FESTIVE=on|off|auto lets the theme be flipped without a release.

export type FestiveMode = 'on' | 'off' | 'auto';

export const SEASON_TIME_ZONE = 'Europe/Kyiv';

export function parseFestiveMode(value: string | null | undefined): FestiveMode {
	const mode = value?.trim().toLowerCase();
	return mode === 'on' || mode === 'off' ? mode : 'auto';
}

/** Calendar day in Kyiv: the server runs in UTC, the visitor in any zone. */
export function kyivDate(now: Date): { year: number; month: number; day: number } {
	const parts = new Intl.DateTimeFormat('en-GB', {
		timeZone: SEASON_TIME_ZONE,
		year: 'numeric',
		month: 'numeric',
		day: 'numeric'
	}).formatToParts(now);
	const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value);
	return { year: pick('year'), month: pick('month'), day: pick('day') };
}

export function isFestive(now: Date, mode: FestiveMode = 'auto'): boolean {
	if (mode === 'on') return true;
	if (mode === 'off') return false;
	const { month, day } = kyivDate(now);
	return month === 12 || (month === 1 && day <= 14);
}
