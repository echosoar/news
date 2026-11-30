const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

function toMilliseconds(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return null;

  return Math.abs(numericValue) < 1e12 ? numericValue * 1000 : numericValue;
}

function isBeforeFileDate(item, dateStartInBeijing) {
  if (!item || typeof item !== "object" || !Array.isArray(item.links)) return false;
  if (item.links.length === 0) return false;

  return item.links.every((link) => {
    if (!link || typeof link !== "object") return false;
    const timestamp = toMilliseconds(link.time);
    return timestamp !== null && timestamp < dateStartInBeijing;
  });
}

const files = fs
  .readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isFile() && DATE_FILE_RE.test(entry.name))
  .map((entry) => entry.name)
  .sort();

let removedTotal = 0;
let changedFiles = 0;

for (const fileName of files) {
  const filePath = path.join(ROOT, fileName);
  const payload = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!Array.isArray(payload.summary)) continue;

  const date = fileName.slice(0, -5);
  const dateStartInBeijing = Date.parse(`${date}T00:00:00+08:00`);
  if (!Number.isFinite(dateStartInBeijing)) continue;

  const keptSummary = payload.summary.filter(
    (item) => !isBeforeFileDate(item, dateStartInBeijing),
  );
  const removedCount = payload.summary.length - keptSummary.length;

  if (removedCount === 0) continue;

  payload.summary = keptSummary;
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  removedTotal += removedCount;
  changedFiles += 1;
  console.log(`${fileName}: removed ${removedCount} summary item(s)`);
}

console.log(
  `Done: removed ${removedTotal} summary item(s) from ${changedFiles} file(s).`,
);
