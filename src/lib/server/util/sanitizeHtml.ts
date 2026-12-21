import sanitizeHtml from 'sanitize-html';

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: ['span', 'b', 'i', 'u', 'strong', 'em', 'br'],
	allowedAttributes: {
		span: ['style']
	},
	allowedStyles: {
		'*': {
			color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i, /^[a-z]+$/i],
			'font-size': [/^\d+(?:\.\d+)?rem$/i],
			'font-weight': [/^(normal|bold|bolder|lighter|[1-9]00)$/i],
			'font-style': [/^(normal|italic|oblique)$/i],
			'text-decoration': [
				/^(none|underline|line-through|overline)(\s+(none|underline|line-through|overline))*$/i
			]
		}
	},
	// Disallow raw text/entities that could smuggle markup; keep the rendered text.
	disallowedTagsMode: 'discard',
	allowedSchemes: ['http', 'https', 'mailto']
};

/**
 * Sanitizes staff HTML for {@html}.
 * @param html - Raw DB HTML.
 * @returns Sanitized HTML or null.
 */
export function sanitizeNote(html: string | null | undefined): string | null {
	if (!html) return null;

	const sanitized = sanitizeHtml(html, SANITIZE_OPTIONS).trim();
	return sanitized.length > 0 ? sanitized : null;
}

const SANITIZE_ICON_OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: ['svg', 'title', 'path', 'circle', 'rect', 'polygon', 'g'],
	allowedAttributes: {
		// sanitize-html lowercases attribute names, so viewBox is matched as viewbox.
		// The HTML parser re-adjusts it for inline SVG, rendering is unaffected.
		svg: ['viewbox', 'xmlns', 'role', 'aria-hidden', 'width', 'height'],
		path: ['d', 'fill', 'fill-rule', 'clip-rule'],
		circle: ['cx', 'cy', 'r', 'fill'],
		rect: ['x', 'y', 'width', 'height', 'rx', 'fill'],
		polygon: ['points', 'fill'],
		g: ['fill', 'fill-rule', 'clip-rule']
	},
	// No style attributes: brand colour comes from the separate icon_color column.
	disallowedTagsMode: 'discard',
	allowedSchemes: ['http', 'https', 'mailto']
};

/**
 * Sanitizes a platform icon SVG for {@html}.
 *
 * Shape paths without an explicit `fill` get `fill="currentColor"` so the
 * caller's brand colour (via CSS `color`) applies to simple-icons markup,
 * which ships without any fill.
 * @param svg - Raw DB SVG markup.
 * @returns Sanitized SVG or null.
 */
export function sanitizeIconSvg(svg: string | null | undefined): string | null {
	if (!svg) return null;

	const sanitized = sanitizeHtml(svg, SANITIZE_ICON_OPTIONS).trim();
	if (sanitized.length === 0) return null;
	return sanitized.replace(
		/<(path|circle|rect|polygon|g)(?![^>]*\bfill=)/g,
		'<$1 fill="currentColor"'
	);
}

const SANITIZE_LOGO_SVG_OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: [
		'svg',
		'title',
		'path',
		'circle',
		'ellipse',
		'rect',
		'polygon',
		'polyline',
		'line',
		'g'
	],
	allowedAttributes: {
		svg: [
			'viewbox',
			'xmlns',
			'role',
			'aria-hidden',
			'width',
			'height',
			'fill',
			'stroke',
			'stroke-width',
			'stroke-linecap',
			'stroke-linejoin'
		],
		path: ['d', 'fill', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
		circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width'],
		ellipse: ['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width'],
		rect: ['x', 'y', 'width', 'height', 'rx', 'ry', 'fill', 'stroke', 'stroke-width'],
		polygon: ['points', 'fill', 'stroke', 'stroke-width'],
		polyline: ['points', 'fill', 'stroke', 'stroke-width'],
		line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-linecap'],
		g: ['fill', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']
	},
	disallowedTagsMode: 'discard',
	allowedSchemes: ['http', 'https', 'mailto']
};

/**
 * Sanitizes an admin-provided logo SVG (supports both Lucide stroke icons and filled SVGs).
 * Replaces explicit stroke/fill colors (other than `none`) with `currentColor` so CSS `color` recolors cleanly.
 * @param svg - Raw SVG markup.
 * @returns Sanitized SVG or null.
 */
export function sanitizeLogoSvg(svg: string | null | undefined): string | null {
	if (!svg) return null;

	const sanitized = sanitizeHtml(svg, SANITIZE_LOGO_SVG_OPTIONS).trim();
	if (!sanitized || !sanitized.toLowerCase().includes('<svg')) return null;

	const normalized = sanitized
		.replace(/\b(fill|stroke)="(?!none"|currentColor")[^"]*"/gi, '$1="currentColor"')
		.replace(/\s(width|height)="[^"]*"/gi, '');

	// If neither fill nor stroke is specified on <svg> or shapes, default shapes to fill="currentColor".
	if (!/\b(fill|stroke)=/i.test(normalized)) {
		return normalized.replace(
			/<(path|circle|ellipse|rect|polygon|polyline|line|g)(?![^>]*\b(fill|stroke)=)/gi,
			'<$1 fill="currentColor"'
		);
	}

	return normalized;
}

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

/**
 * Validates a platform brand colour for use in a `style` attribute.
 * @param color - Raw DB colour.
 * @returns Colour or null.
 */
export function sanitizeHexColor(color: string | null | undefined): string | null {
	if (!color) return null;
	return HEX_COLOR_PATTERN.test(color.trim()) ? color.trim() : null;
}
