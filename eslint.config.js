import { neostandard } from 'neostandard'

const configs = neostandard()

// Soften all stylistic (@stylistic/*) rules from errors to warnings.
// Rationale: style issues do not prevent code from working; they are
// surfaced as warnings so they are visible without blocking, and so
// students learn not to ignore them (warnings still deserve attention).
// Correctness/logic rules keep their original (error) severity.
for (const config of configs) {
  if (!config.rules) continue
  for (const [rule, value] of Object.entries(config.rules)) {
    if (rule.startsWith('@stylistic/')) {
      config.rules[rule] = Array.isArray(value) ? ['warn', ...value.slice(1)] : 'warn'
    }
  }
}

export default configs
