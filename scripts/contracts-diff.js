const { spawnSync } = require('child_process');
const path = require('path');

const [, , baseSpec, newSpec] = process.argv;

if (!baseSpec || !newSpec) {
  console.error('Usage: node scripts/contracts-diff.js <baseSpec> <newSpec>');
  process.exit(1);
}

const bin = path.join(
  __dirname,
  '..',
  'node_modules',
  '.bin',
  `openapi-changes${process.platform === 'win32' ? '.cmd' : ''}`
);

const useShell = process.platform === 'win32';
const result = spawnSync(
  bin,
  ['report', baseSpec, newSpec, '--no-color', '--no-logo'],
  { encoding: 'utf8', shell: useShell }
);

if (result.error) {
  console.error('Failed to run openapi-changes:', result.error.message);
  process.exit(result.status || 1);
}

if (result.status !== 0 && !result.stdout) {
  console.error(result.stderr || 'openapi-changes failed');
  process.exit(result.status || 1);
}

let report;
try {
  report = JSON.parse(result.stdout);
} catch (err) {
  console.error('Failed to parse openapi-changes output');
  console.error(result.stdout);
  console.error(result.stderr);
  process.exit(1);
}

const summary = report.reportSummary || {};
const counts = Object.values(summary).reduce(
  (acc, section) => {
    acc.total += section?.totalChanges ?? 0;
    acc.breaking += section?.breakingChanges ?? 0;
    return acc;
  },
  { total: 0, breaking: 0 }
);

if (report.changes?.length) {
  const details = report.changes
    .slice(0, 10)
    .map(
      (change) =>
        `${change.breaking ? 'BREAKING' : 'non-breaking'}: ${change.property} ${change.changeText}`
    );
  console.log('Change details:');
  details.forEach((line) => console.log(` - ${line}`));
}

console.log(`Detected ${counts.total} change(s); breaking: ${counts.breaking}.`);

if (counts.breaking > 0) {
  console.error('Breaking changes detected.');
  process.exit(1);
}

process.exit(0);
