import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { z } from 'zod/v4';
import { eq } from 'drizzle-orm';
import { db, schema } from '$lib/server/db';
import { requireStaff } from '$lib/server/auth';
import { sanitizeHexColor, sanitizeLogoSvg } from '$lib/server/util/sanitizeHtml';
import { hexColor } from '$lib/schemas/common';
import { AppError, ERROR_CODES } from '$lib/errors';

const CreateLogoIconSchema = z.object({
	name: z.string().trim().min(1, 'Name is required').max(64),
	svg: z.string().trim().min(1, 'SVG markup is required').max(20_000),
	defaultColor: hexColor.nullable().default(null)
});

const UpdateLogoIconSchema = CreateLogoIconSchema.extend({
	logoIconId: z.uuid()
});

const DeleteLogoIconSchema = z.object({
	logoIconId: z.uuid()
});

export const createLogoIcon = command(CreateLogoIconSchema, async (data) => {
	await requireStaff();

	const sanitizedSvg = sanitizeLogoSvg(data.svg);
	if (!sanitizedSvg) {
		error(400, 'Invalid SVG markup. Paste a valid <svg> element.');
	}

	try {
		const [created] = await db
			.insert(schema.logoIcon)
			.values({
				name: data.name,
				svg: sanitizedSvg,
				defaultColor: sanitizeHexColor(data.defaultColor)
			})
			.returning();

		return { success: true as const, icon: created };
	} catch (err) {
		throw new AppError(ERROR_CODES.forms.INTERNAL_ERROR, {
			cause: err,
			context: { action: 'createLogoIcon' }
		});
	}
});

export const updateLogoIcon = command(UpdateLogoIconSchema, async (data) => {
	await requireStaff();

	const sanitizedSvg = sanitizeLogoSvg(data.svg);
	if (!sanitizedSvg) {
		error(400, 'Invalid SVG markup. Paste a valid <svg> element.');
	}

	try {
		await db
			.update(schema.logoIcon)
			.set({
				name: data.name,
				svg: sanitizedSvg,
				defaultColor: sanitizeHexColor(data.defaultColor)
			})
			.where(eq(schema.logoIcon.logoIconId, data.logoIconId));
	} catch (err) {
		throw new AppError(ERROR_CODES.forms.INTERNAL_ERROR, {
			cause: err,
			context: { action: 'updateLogoIcon', logoIconId: data.logoIconId }
		});
	}

	return { success: true as const };
});

export const deleteLogoIcon = command(DeleteLogoIconSchema, async ({ logoIconId }) => {
	await requireStaff();

	try {
		await db.delete(schema.logoIcon).where(eq(schema.logoIcon.logoIconId, logoIconId));
	} catch (err) {
		throw new AppError(ERROR_CODES.forms.INTERNAL_ERROR, {
			cause: err,
			context: { action: 'deleteLogoIcon', logoIconId }
		});
	}

	return { success: true as const };
});
