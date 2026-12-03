import { describe, expect, it } from "bun:test";
import {
	dpiLevel,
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
