# AGENTS.md

This document provides guidelines for AI coding agents working in this repository.

## Project Overview

**db-schema-diff** is a CLI tool that compares PostgreSQL database schemas. It's a simple, focused utility with minimal dependencies.

- **Language**: JavaScript (ES Modules) + one TypeScript file
- **Runtime**: Node.js v22.21.1
- **Dependencies**: `pg` (PostgreSQL client) only
- **Structure**: Flat file structure (no src/ directory)

## Build, Lint, and Test Commands

### Running the Application

```bash
# Run the CLI tool
npm start <DB_URL_A> <DB_URL_B> [options]

# Or directly
node index.js <DB_URL_A> <DB_URL_B> [options]

# With options
node index.js $DB1 $DB2 --label-a "Dev" --label-b "Prod"
node index.js $DB1 $DB2 --json
node index.js $DB1 $DB2 --summary
```

### TypeScript File

The `db.ts` file is a standalone migration script:

```bash
# Run TypeScript file (tsx not in dependencies, install globally if needed)
npx tsx db.ts
```

### Testing, Linting, Building

**⚠️ No testing or linting infrastructure exists in this project.**

- No test framework (Jest, Vitest, Mocha)
- No linting (ESLint, Prettier)
- No build process (files run directly)
- No TypeScript compilation setup

If adding tests or linting, follow these patterns:
- Keep it minimal (align with the project's philosophy)
- Use ES modules
- Prefer minimal external dependencies

## Code Style Guidelines

### Module System

- **ES Modules**: `"type": "module"` in package.json
- Always use `.js` extension in imports: `import { foo } from './bar.js'`
- No CommonJS (`require`/`module.exports`)

### Imports

```javascript
// Pattern 1: Named imports from local modules (MUST include .js extension)
import { fetchSchema } from './schema.js';
import { compareSchemas } from './diff.js';

// Pattern 2: Default imports from npm packages
import pg from 'pg';
const { Client } = pg;  // Destructure from default import when needed
```

**Import ordering** (informal, but observed):
1. External packages first
2. Local modules second
3. No blank lines between groups in this codebase

### Formatting

- **Indentation**: 2 spaces (no tabs)
- **Semicolons**: Always use semicolons
- **Quotes**: Single quotes for JavaScript (`'string'`), double quotes for TypeScript (`"string"`)
- **Line length**: No strict limit, but keep reasonable (~80-100 chars preferred)
- **Trailing commas**: Not consistently used; match surrounding code

### Types

**JavaScript files**: No type annotations (pure JavaScript)

```javascript
// No JSDoc types
export async function fetchSchema(dbUrl) {
  // ...
}
```

**TypeScript file** (`db.ts`): Explicit types where helpful

```typescript
// Use Record, Array, explicit types
const CONFIG: Record<string, string[]> = { ... };

// Type function parameters and returns
function migrate(state: State): { updated: boolean; state: State } {
  // ...
}

// Type query results
const { rows } = await client.query<{ id: string; data: unknown }>(...);
```

### Naming Conventions

- **Variables/Functions**: `camelCase` (`fetchSchema`, `compareSchemas`, `urlA`)
- **Global Constants**: `SCREAMING_SNAKE_CASE` for configuration constants
- **Local Constants**: `camelCase` (e.g., `const client = ...`)
- **File Names**: kebab-case for entry points (`index.js`), camelCase for modules (`schema.js`, `diff.js`)
- **Functions**: Descriptive, verb-based names (`fetchTables`, `diffColumns`, `printDiff`)

### Function Declarations

```javascript
// Pattern 1: Async named function declarations (public API)
export async function fetchSchema(dbUrl) { ... }

// Pattern 2: Regular function declarations (internal)
function getFlag(arr, flag) { ... }

// Pattern 3: Arrow functions for simple utilities
const red = s => `${c.red}${s}${c.reset}`;

// Pattern 4: Async main function
async function main() { ... }
```

**Prefer named function declarations over arrow functions for top-level functions.**

### Error Handling

```javascript
// Pattern 1: Try-catch with user-friendly error messages and process.exit
try {
  schemaA = await fetchSchema(urlA);
  console.log(green('OK'));
} catch (err) {
  console.log(red('FAILED'));
  console.error(red(`  Error: ${err.message}`));  // Use err.message
  process.exit(1);  // Always exit with code 1 on errors
}

// Pattern 2: Top-level .catch() handler
main().catch(err => {
  console.error(red(`\nUnexpected error: ${err.message}`));
  process.exit(1);
});

// Pattern 3: Always use finally for resource cleanup
try {
  const results = await Promise.all([...]);
  return results;
} finally {
  await client.end();  // Always close database connections
}
```

**Error handling principles:**
- Always use `err.message` for user-facing errors
- Exit with code 1 on errors
- Clean up resources (DB connections) in `finally` blocks
- No custom error classes
- No error recovery mechanisms (fail fast)

### Code Organization

- **Flat structure**: All main files in root directory
- **Function organization**: Group related functions together
- **Helper functions**: Define before use
- **Exports**: At function declaration level (`export async function ...`)
- **No classes**: Functional programming style throughout

### Comments

```javascript
// Use section dividers for major sections
// ── ANSI colors (no external deps) ──────────────────────────────────────────

/**
 * Multi-line comments for exported functions (JSDoc style, but no types)
 * Describe what the function returns.
 */
export async function fetchSchema(dbUrl) { ... }

// Single-line comments for inline clarification
// pg's connection string parser ignores our ssl object when sslmode is in the URL.
```

### Database Interactions

```javascript
// Pattern 1: Create client with SSL handling
const client = new Client({
  connectionString: url.toString(),
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
});
await client.connect();

// Pattern 2: Parallel queries for efficiency
const [tables, columns, indexes, foreignKeys, enums] = await Promise.all([
  fetchTables(client),
  fetchColumns(client),
  fetchIndexes(client),
  fetchForeignKeys(client),
  fetchEnums(client),
]);

// Pattern 3: Always close connections
try {
  // ... queries
} finally {
  await client.end();
}
```

## Common Patterns

### CLI Argument Parsing

Manual parsing (no commander.js or yargs):

```javascript
const args = process.argv.slice(2);
const jsonOut = args.includes('--json');
const label = getFlag(args, '--label-a') ?? 'default';

function getFlag(arr, flag) {
  const i = arr.indexOf(flag);
  return i !== -1 ? arr[i + 1] : null;
}
```

### ANSI Colors (No External Dependencies)

```javascript
const c = { reset: '\x1b[0m', red: '\x1b[31m', green: '\x1b[32m' };
const red = s => `${c.red}${s}${c.reset}`;
```

## Security Notes

- **Do not commit credentials**: The `db.ts` file currently contains hardcoded credentials. Never commit real credentials.
- **Use environment variables**: For sensitive data, use `process.env.DATABASE_URL`

## Philosophy

This project follows a minimalist philosophy:
- Minimal dependencies (only `pg`)
- No build tooling or bundling
- DIY approach for utilities (colors, argument parsing)
- Functional programming style
- Direct, imperative code
- Fail fast with clear error messages

When contributing, maintain this simplicity. Avoid adding unnecessary dependencies or abstraction layers.
