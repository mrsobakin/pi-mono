/**
 * Mouse event types and parsing for terminal SGR mouse mode.
 */

/** Parsed mouse event from SGR-encoded input */
export interface SgrMouseEvent {
	button: number;
	x: number;
	y: number;
	eventType: "press" | "release" | "move" | "wheel";
	wheelDirection: "up" | "down" | "left" | "right";
}

/** Enable terminal SGR mouse tracking (press, drag, SGR encoding) */
export const SGR_MOUSE_ENABLE = "\x1b[?1000h\x1b[?1002h\x1b[?1006h";

/** Disable terminal SGR mouse tracking */
export const SGR_MOUSE_DISABLE = "\x1b[?1000l\x1b[?1002l\x1b[?1006l";

/**
 * Parse an SGR-encoded mouse event from terminal input.
 * Format: ESC [ < Cb ; Cx ; Cy M (press) or m (release)
 * With SGR mode (1006): ESC [ < Cb ; Cx ; Cy M/m
 */
export function parseSgrMouseEvent(data: string): SgrMouseEvent | null {
	const sgrMatch = data.match(/^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/);
	if (sgrMatch) {
		const button = parseInt(sgrMatch[1], 10);
		const x = parseInt(sgrMatch[2], 10);
		const y = parseInt(sgrMatch[3], 10);
		const isPress = sgrMatch[4] === "M";

		if (button === 64) {
			return { button, x, y, eventType: "wheel", wheelDirection: "up" };
		}
		if (button === 65) {
			return { button, x, y, eventType: "wheel", wheelDirection: "down" };
		}

		return {
			button: button & 3,
			x,
			y,
			eventType: isPress ? "press" : "release",
			wheelDirection: "up" as const,
		};
	}

	return null;
}
