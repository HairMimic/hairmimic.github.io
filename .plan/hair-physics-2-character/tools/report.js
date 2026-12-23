// What check("physics") measures, worst value per row over all presets. Evaluated in hair.html?body=...:
//   window.__opt = { part: "physics", style: undefined }
;(async () => {
	const { part = "physics", style, all = false } = window.__opt ?? {}
	const report = []
	const failures = await __hair.check(part, style, report)
	const rows = new Map()
	for (const { style, what, value, most } of report) {
		const key = all ? `${style}: ${what}` : what.replace(/ on the side of .X/, "").replace(/, (turn|nod|wind|stroke|comb|rake|tail|tuck)$/, "").replace(/(after a|s after a) (turn|nod|stroke|comb|rake|tail|tuck)/, "$1 motion")
		const row = rows.get(key)
		if (!row || value / most > row.value / row.most) rows.set(key, { value, most, style, what })
	}
	const lines = [...rows].map(([key, { value, most, style, what }]) => `${value.toFixed(3).padStart(9)} of ${String(most).padEnd(6)} ${key}   (${style}; ${what})`)
	return [new URLSearchParams(location.search).get("body") ?? "bust", ...lines, "failures: " + JSON.stringify(failures)].join("\n")
})()
