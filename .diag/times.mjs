// Prints each test of a Playwright JSON report with its project, its status and its time in seconds
import { readFileSync } from 'node:fs'

const [path, name] = process.argv.slice(2)
const report = JSON.parse(readFileSync(path, 'utf8'))
const walk = (suite) => [
  ...(suite.specs ?? []).flatMap((spec) =>
    spec.tests.flatMap((test) =>
      test.results.map((result) => ({
        title: spec.title.replace(/.*\((part [0-9]+ of [0-9]+).*\)$/u, '$1').slice(0, 90),
        mode: spec.title.startsWith('no tap') ? 'finger' : spec.title.startsWith('no press') ? 'mouse' : '',
        project: test.projectName,
        status: result.status,
        seconds: (result.duration / 1000).toFixed(1),
      })),
    ),
  ),
  ...(suite.suites ?? []).flatMap(walk),
]
for (const row of report.suites.flatMap(walk)) {
  console.log(`${name}: ${row.project} ${row.mode} ${row.title} ${row.status} ${row.seconds}s`)
}
