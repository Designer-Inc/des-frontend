import { describe, expect, it } from "bun:test";
import {
	checkFileMeta,
	checkImageSize,
	checkSvg,
	dpiLevel,
	effectiveDpi,
	svgPixelSize
} from "./rules";

describe("file meta", () => {
	it("accepts a 2 MB png", () => {
		expect(checkFileMeta({ type: "image/png", size: 2 * 1024 * 1024 })).toEqual([]);
	});

	it("rejects a pdf", () => {
		expect(checkFileMeta({ type: "application/pdf", size: 1024 })[0]?.code).toBe(
			"UNSUPPORTED_MEDIA_TYPE"
		);
	});

	it("rejects a file above 10 MB", () => {
		expect(checkFileMeta({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 })[0]?.code).toBe(
			"PAYLOAD_TOO_LARGE"
		);
	});
});

describe("image size", () => {
	it("accepts 1000x1000", () => {
		expect(checkImageSize(1000, 1000)).toEqual([]);
	});

	it("rejects 999x2000", () => {
		expect(checkImageSize(999, 2000)[0]?.code).toBe("IMAGE_TOO_SMALL");
	});
});

describe("svg safety", () => {
	it("accepts a plain svg", () => {
		expect(checkSvg('<svg width="10" height="10"><rect /></svg>')).toEqual([]);
	});

	it("rejects a script", () => {
		expect(checkSvg('<svg><script>alert(1)</script></svg>')[0]?.code).toBe("UNSAFE_SVG");
	});

	it("rejects an event handler", () => {
		expect(checkSvg('<svg onload="alert(1)"></svg>')[0]?.code).toBe("UNSAFE_SVG");
	});

	it("rejects an external href", () => {
		expect(checkSvg('<svg><image href="https://example.com/a.png" /></svg>')[0]?.code).toBe(
			"UNSAFE_SVG"
		);
	});
});

describe("svg size", () => {
	it("reads width and height", () => {
		expect(svgPixelSize('<svg width="1200" height="800"></svg>')).toEqual({
			width: 1200,
			height: 800
		});
	});

	it("falls back to viewBox", () => {
		expect(svgPixelSize('<svg viewBox="0 0 300 400"></svg>')).toEqual({
			width: 300,
			height: 400
		});
	});

	it("returns null without dimensions", () => {
		expect(svgPixelSize("<svg></svg>")).toBeNull();
	});
});

describe("dpi", () => {
	it("computes dpi for 1000 px over 300 mm", () => {
		expect(effectiveDpi(1000, 300)).toBeCloseTo(84.67, 1);
	});

	it("returns null for a zero print width", () => {
		expect(effectiveDpi(1000, 0)).toBeNull();
	});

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
