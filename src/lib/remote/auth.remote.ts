import { form, getRequestEvent } from '$app/server';
import { error, invalid } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { auth } from '$lib/server/auth';
import { secretsMatch } from '$lib/server/botAuth';
import { logger } from '$lib/server/logger';
import { ERROR_CODES } from '$lib/errors';
import { RegisterFormSchema } from '$lib/schemas/auth';

const registerAttempts = new Map<string, number[]>();
const REGISTER_LIMIT = 10;
const REGISTER_WINDOW_MS = 15 * 60_000;

/**
 * Sliding-window limiter for registration attempts.
 * @param ip - Client ip.
 * @returns True when allowed.
 */
function checkRegisterRateLimit(ip: string): boolean {
	const now = Date.now();
	const attempts = (registerAttempts.get(ip) ?? []).filter((t) => now - t < REGISTER_WINDOW_MS);
	if (attempts.length >= REGISTER_LIMIT) {
		registerAttempts.set(ip, attempts);
		return false;
	}
	attempts.push(now);
	registerAttempts.set(ip, attempts);
	if (registerAttempts.size > 1000) {
		const oldest = [...registerAttempts.entries()].sort(
			(a, b) => (a[1][0] ?? 0) - (b[1][0] ?? 0)
		)[0];
		if (oldest) registerAttempts.delete(oldest[0]);
	}
	return true;
}

/**
 * Registers a new account.
 * @param input - Registration fields.
 * @returns Validation result.
 */
export const register = form(RegisterFormSchema, async (data, issue) => {
	const event = getRequestEvent();
	const ip = event.getClientAddress();

	if (!checkRegisterRateLimit(ip)) {
		logger.warn('Rate-limited registration attempt', { ip });
		error(429, 'Too many registration attempts. Please try again later.');
	}

	const expectedCode = env.REGISTRATION_CODE;
	if (!expectedCode || !secretsMatch(data.registrationCode, expectedCode)) {
		// Do not log the attempted email — registration is unauthenticated input.
		logger.warn('Registration attempt with invalid code');
		invalid(issue.registrationCode(ERROR_CODES.auth.INVALID_REGISTRATION_CODE.message));
	}

	const { request } = event;

	try {
		const result = await auth.api.signUpEmail({
			body: {
				name: data.name,
				email: data.email,
				password: data.password
			},
			headers: request.headers
		});

		if (!result) {
			invalid(issue.email('Could not create account. The email may already be in use.'));
		}
	} catch (e) {
		logger.error('Sign-up failed', {
			error: e instanceof Error ? e.message : String(e)
		});
		invalid(issue.email('Could not create account. The email may already be in use.'));
	}

	return { success: true as const };
});
