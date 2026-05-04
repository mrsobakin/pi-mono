import { Container } from "./container.ts";
import { getKeybindings } from "./keybindings.ts";
import type { SgrMouseEvent } from "./mouse.ts";

const WHEEL_SCROLL_DELTA = 3;

export interface ScrollRenderResult {
	lines: string[];
	scroll?: { ansi: string; delta: number };
}

/**
 * ScrollContainer wraps child components in a scrollable viewport.
 */
export class ScrollContainer extends Container {
	private _prevWidth = 0;
	private _prevHeight = 0;

	private _scrollOffset = 0;
	private _prevScrollOffset = 0;
	private _prevMaxOffset = 0;

	// Public API

	get scrollOffset(): number {
		return this._scrollOffset;
	}

	scrollBy(delta: number): void {
		this._scrollOffset = Math.max(0, Math.min(this._scrollOffset + delta, this._prevMaxOffset));
	}

	scrollTo(offset: number): void {
		this._scrollOffset = Math.max(0, Math.min(offset, this._prevMaxOffset));
	}

	scrollToTop(): void {
		this._scrollOffset = 0;
	}

	scrollToBottom(): void {
		this._scrollOffset = this._prevMaxOffset;
	}

	handleInput(data: string): boolean {
		const kb = getKeybindings();
		const bindings = [
			{ id: "tui.scroll.pageUp" as const, action: () => this.scrollBy(-this._prevHeight) },
			{ id: "tui.scroll.pageDown" as const, action: () => this.scrollBy(this._prevHeight) },
			{ id: "tui.scroll.top" as const, action: () => this.scrollToTop() },
			{ id: "tui.scroll.bottom" as const, action: () => this.scrollToBottom() },
			{ id: "tui.scroll.halfPageUp" as const, action: () => this.scrollBy(-Math.floor(this._prevHeight / 2)) },
			{ id: "tui.scroll.halfPageDown" as const, action: () => this.scrollBy(Math.floor(this._prevHeight / 2)) },
			{ id: "tui.scroll.lineUp" as const, action: () => this.scrollBy(-1) },
			{ id: "tui.scroll.lineDown" as const, action: () => this.scrollBy(1) },
		];

		for (const { id, action } of bindings) {
			if (kb.matches(data, id)) {
				action();
				return true;
			}
		}
		return false;
	}

	handleMouseEvent(event: SgrMouseEvent): boolean {
		if (event.eventType !== "wheel") return false;
		if (event.wheelDirection === "up") {
			this.scrollBy(-WHEEL_SCROLL_DELTA);
			return true;
		}
		if (event.wheelDirection === "down") {
			this.scrollBy(WHEEL_SCROLL_DELTA);
			return true;
		}
		return false;
	}

	// Component lifecycle

	clear(): void {
		super.clear();
		this._scrollOffset = 0;
		this._prevScrollOffset = 0;
		this._prevMaxOffset = 0;
	}

	// Rendering

	renderViewport(width: number, height: number, scrollRegionStart = 1): ScrollRenderResult {
		if (height <= 0 || width <= 0) return { lines: [] };

		const allLines = super.render(width);
		const contentHeight = allLines.length;
		const maxOffset = Math.max(0, contentHeight - height);

		// Compute hardware scroll optimization BEFORE auto-scroll adjustment
		let scroll: { ansi: string; delta: number } | undefined;
		if (width === this._prevWidth && height === this._prevHeight) {
			const delta = this._scrollOffset - this._prevScrollOffset;
			if (delta !== 0 && Math.abs(delta) < height) {
				const absDelta = Math.abs(delta);
				const regionEnd = scrollRegionStart + height - 1;
				const ansi = `\x1b[${scrollRegionStart};${regionEnd}r${delta > 0 ? `\x1b[${absDelta}S` : `\x1b[${absDelta}T`}\x1b[r`;
				scroll = { ansi, delta };
			}
		}

		// Auto-scroll to bottom if at bottom when content changes
		const wasAtBottom = this._scrollOffset >= this._prevMaxOffset;
		if (wasAtBottom) {
			this._scrollOffset = maxOffset;
		} else {
			this._scrollOffset = Math.max(0, Math.min(this._scrollOffset, maxOffset));
		}

		this._prevWidth = width;
		this._prevHeight = height;
		this._prevScrollOffset = this._scrollOffset;
		this._prevMaxOffset = maxOffset;

		let lines: string[];
		if (contentHeight <= height) {
			lines = [...allLines];
			while (lines.length < height) lines.push("");
		} else {
			lines = allLines.slice(this._scrollOffset, this._scrollOffset + height);
		}

		return { lines, scroll };
	}
}
