import { describe, it, expect } from 'vitest';
import { formatIsoWeekLine, formatWeekDates, formatWeekRange } from './dateUtils';

describe('formatIsoWeekLine', () => {
	it('formats a week within one month', () => {
		expect(formatIsoWeekLine(2026, 41)).toBe('5-11 October 2026, week 41');
	});

	it('formats a week spanning two months', () => {
		expect(formatIsoWeekLine(2025, 40)).toBe('29 September - 5 October 2025, week 40');
	});

	it('formats a week spanning two years', () => {
		expect(formatIsoWeekLine(2025, 1)).toBe('30 December 2024 - 5 January 2025, week 1');
	});
});

describe('formatWeekDates / formatWeekRange', () => {
	it('aligns week 1 with ISO week rules when Jan 1 is Fri/Sat/Sun (2027)', () => {
		expect(formatWeekDates(2027, 1)).toBe('4-10 January');
		expect(formatWeekRange(2027, 1)).toBe('Week 1, 4-10 January');
	});
});
