import { auth } from '$lib/server/auth';
import { error, type RequestEvent } from '@sveltejs/kit';

export const GET = async (event: RequestEvent) => {
	return auth.handler(event.request);
};

export const POST = async (event: RequestEvent) => {
	// Registration is gated by REGISTRATION_CODE in src/lib/remote/auth.remote.ts.
	if (event.url.pathname.startsWith('/api/auth/sign-up')) {
		error(403, 'Forbidden');
	}

	return auth.handler(event.request);
};
