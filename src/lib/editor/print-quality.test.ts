import { describe, expect, it } from "bun:test";
import {
	dpiLevel,
	worstDpi,
	effectiveDpi,
	isTooSmall,
	unsafeSvgReason
} from "./print-quality";

describe("effective dpi", () => {
	it("computes dpi for 1000 px over 300 mm", () => {
		expect(effectiveDpi(1000, 300)).toBeCloseTo(84.67, 1);
	});

	it("returns null for a zero print width", () => {
		expect(effectiveDpi(1000, 0)).toBeNull();
	});
});

describe("dpi level", () => {
	it("blocks below 72", () => {
		expect(dpiLevel(42.3)).toBe("too_low");
	});

	it("warns from 72 to 149", () => {
		expect(dpiLevel(72)).toBe("warning");
		expect(dpiLevel(149.9)).toBe("warning");
	});

	it("passes from 150", () => {
		expect(dpiLevel(150)).toBe("ok");
	});
});

describe("minimum size", () => {
	it("accepts 1000x1000", () => {
		expect(isTooSmall(1000, 1000)).toBe(false);
	});

	it("rejects 999x2000", () => {
		expect(isTooSmall(999, 2000)).toBe(true);
	});
});

describe("svg safety", () => {
	it("accepts a plain svg", () => {
		expect(unsafeSvgReason('<svg width="10" height="10"><rect /></svg>')).toBeNull();
	});

	it("reports a script", () => {
		expect(unsafeSvgReason("<svg><script>alert(1)</script></svg>")).toContain("скрипт");
	});

	it("reports an event handler", () => {
		expect(unsafeSvgReason('<svg onload="alert(1)"></svg>')).toContain("обробник події");
	});

	it("reports an external href", () => {
		expect(unsafeSvgReason('<svg><image href="https://example.com/a.png" /></svg>')).toContain(
			"зовнішнє посилання"
		);
	});
});

describe("worst dpi", () => {
	it("picks the lowest dpi image", () => {
		// 1000 px over 300 mm at 2.5 px/mm canvas = 750 canvas px wide.
		const result = worstDpi(
			[
				{ widthPx: 2000, scaleX: 0.1, layer: 0 },
				{ widthPx: 1000, scaleX: 0.75, layer: 2 }
			],
			2.5
		);
		expect(result?.layer).toBe(2);
		expect(result?.dpi).toBeCloseTo(84.67, 1);
		expect(result?.level).toBe("warning");
	});

	it("returns null without images", () => {
		expect(worstDpi([], 2.5)).toBeNull();
	});
});
