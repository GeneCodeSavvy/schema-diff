#!/usr/bin/env node
import { fetchSchema } from './schema.js';
import { compareSchemas } from './diff.js';

// ── ANSI colors (no external deps) ──────────────────────────────────────────
const c = {
  reset:  '\x1b[0m',
  bold:   '\x1b[1m',
  red:    '\x1b[31m',
  green:  '\x1b[32m',
  yellow: '\x1b[33m',
  cyan:   '\x1b[36m',
  gray:   '\x1b[90m',
  bgRed:  '\x1b[41m',
  bgGreen:'\x1b[42m',
};

const red    = s => `${c.red}${s}${c.reset}`;
const green  = s => `${c.green}${s}${c.reset}`;
const yellow = s => `${c.yellow}${s}${c.reset}`;
const cyan   = s => `${c.cyan}${s}${c.reset}`;
const bold   = s => `${c.bold}${s}${c.reset}`;
const gray   = s => `${c.gray}${s}${c.reset}`;

// ── CLI args ─────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);

if (args.length < 2 || args.includes('--help') || args.includes('-h')) {
  console.log(`
${bold('db-schema-diff')} — Compare two PostgreSQL database schemas

${bold('Usage:')}
  node index.js <DB_URL_A> <DB_URL_B> [options]

${bold('Options:')}
  --label-a <name>   Label for first DB   (default: "DB A")
  --label-b <name>   Label for second DB  (default: "DB B")
  --json             Output raw JSON diff
  --summary          Only show summary counts (no detail)
  -h, --help         Show this help

${bold('Examples:')}
  node index.js postgres://user:pass@host1/db1 postgres://user:pass@host2/db2
  node index.js $DEV_DB $PROD_DB --label-a Dev --label-b Prod
`);
  process.exit(0);
}

const urlA    = args[0];
const urlB    = args[1];
const labelA  = getFlag(args, '--label-a') ?? 'DB A';
const labelB  = getFlag(args, '--label-b') ?? 'DB B';
const jsonOut = args.includes('--json');
const summary = args.includes('--summary');

function getFlag(arr, flag) {
  const i = arr.indexOf(flag);
  return i !== -1 ? arr[i + 1] : null;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`\n${bold('db-schema-diff')}\n`);
  console.log(`  ${cyan(labelA)}: ${gray(urlA)}`);
  console.log(`  ${cyan(labelB)}: ${gray(urlB)}\n`);

  let schemaA, schemaB;

  process.stdout.write(`Fetching schema from ${cyan(labelA)}... `);
  try {
    schemaA = await fetchSchema(urlA);
    console.log(green('OK'));
  } catch (err) {
    console.log(red('FAILED'));
    console.error(red(`  Error: ${err.message}`));
    process.exit(1);
  }

  process.stdout.write(`Fetching schema from ${cyan(labelB)}... `);
  try {
    schemaB = await fetchSchema(urlB);
    console.log(green('OK'));
  } catch (err) {
    console.log(red('FAILED'));
    console.error(red(`  Error: ${err.message}`));
    process.exit(1);
  }

  const diff = compareSchemas(schemaA, schemaB, labelA, labelB);

  if (jsonOut) {
    console.log(JSON.stringify(diff, null, 2));
    return;
  }

  printDiff(diff, labelA, labelB, summary);
}

// ── Renderer ─────────────────────────────────────────────────────────────────
function printDiff(diff, labelA, labelB, summaryOnly) {
  const { tables, enums } = diff;

  let identical = 0, missing = 0, different = 0;

  console.log(`\n${'─'.repeat(60)}`);
  console.log(bold(' TABLES'));
  console.log('─'.repeat(60));

  for (const [table, info] of Object.entries(tables)) {
    if (info.status === 'identical') {
      identical++;
      if (!summaryOnly) console.log(`  ${green('✓')} ${table}`);
    } else if (info.status === 'missing_in_a') {
      missing++;
      console.log(`  ${red('✗')} ${bold(table)} ${red(`[missing in ${info.label}]`)}`);
    } else if (info.status === 'missing_in_b') {
      missing++;
      console.log(`  ${red('✗')} ${bold(table)} ${red(`[missing in ${info.label}]`)}`);
    } else {
      different++;
      console.log(`  ${yellow('~')} ${bold(table)} ${yellow('[different]')}`);

      if (summaryOnly) continue;

      const { columns, indexes, foreignKeys } = info;

      // Columns
      if (Object.keys(columns).length > 0) {
        console.log(`      ${gray('columns:')}`);
        for (const [col, cinfo] of Object.entries(columns)) {
          if (cinfo.status === 'missing_in_a') {
            console.log(`        ${red('+')} ${col} ${gray(`(only in ${labelB})`)} — ${fmtDef(cinfo.definition)}`);
          } else if (cinfo.status === 'missing_in_b') {
            console.log(`        ${red('-')} ${col} ${gray(`(only in ${labelA})`)} — ${fmtDef(cinfo.definition)}`);
          } else {
            console.log(`        ${yellow('~')} ${col}`);
            for (const [field, vals] of Object.entries(cinfo.changes)) {
              console.log(`            ${gray(field+':')} ${red(vals[labelA])} ${gray('→')} ${green(vals[labelB])}`);
            }
          }
        }
      }

      // Indexes
      if (Object.keys(indexes).length > 0) {
        console.log(`      ${gray('indexes:')}`);
        for (const [idx, iinfo] of Object.entries(indexes)) {
          if (iinfo.status === 'missing_in_a') {
            console.log(`        ${red('+')} ${idx} ${gray(`(only in ${labelB})`)}`);
          } else if (iinfo.status === 'missing_in_b') {
            console.log(`        ${red('-')} ${idx} ${gray(`(only in ${labelA})`)}`);
          } else {
            console.log(`        ${yellow('~')} ${idx}`);
            for (const [field, vals] of Object.entries(iinfo.changes)) {
              console.log(`            ${gray(field+':')} ${red(JSON.stringify(vals[labelA]))} ${gray('→')} ${green(JSON.stringify(vals[labelB]))}`);
            }
          }
        }
      }

      // Foreign Keys
      if (Object.keys(foreignKeys).length > 0) {
        console.log(`      ${gray('foreign keys:')}`);
        for (const [fk, fkinfo] of Object.entries(foreignKeys)) {
          if (fkinfo.status === 'missing_in_a') {
            console.log(`        ${red('+')} ${fk} ${gray(`(only in ${labelB})`)}`);
          } else if (fkinfo.status === 'missing_in_b') {
            console.log(`        ${red('-')} ${fk} ${gray(`(only in ${labelA})`)}`);
          } else {
            console.log(`        ${yellow('~')} ${fk}`);
            for (const [field, vals] of Object.entries(fkinfo.changes)) {
              console.log(`            ${gray(field+':')} ${red(vals[labelA])} ${gray('→')} ${green(vals[labelB])}`);
            }
          }
        }
      }
    }
  }

  // Enums
  const enumEntries = Object.entries(enums);
  if (enumEntries.length > 0) {
    console.log(`\n${'─'.repeat(60)}`);
    console.log(bold(' ENUMS'));
    console.log('─'.repeat(60));

    for (const [name, einfo] of enumEntries) {
      if (einfo.status === 'missing_in_a') {
        console.log(`  ${red('+')} ${name} ${gray(`(only in ${labelB})`)} — [${einfo.values.join(', ')}]`);
      } else if (einfo.status === 'missing_in_b') {
        console.log(`  ${red('-')} ${name} ${gray(`(only in ${labelA})`)} — [${einfo.values.join(', ')}]`);
      } else {
        console.log(`  ${yellow('~')} ${name}`);
        if (!summaryOnly) {
          console.log(`      ${labelA}: [${einfo.changes[labelA].join(', ')}]`);
          console.log(`      ${labelB}: [${einfo.changes[labelB].join(', ')}]`);
        }
      }
    }
  }

  // Summary
  const totalTables = Object.keys(tables).length;
  const enumDiffs = enumEntries.length;

  console.log(`\n${'─'.repeat(60)}`);
  console.log(bold(' SUMMARY'));
  console.log('─'.repeat(60));
  console.log(`  Tables total  : ${totalTables}`);
  console.log(`  ${green('Identical')}     : ${identical}`);
  console.log(`  ${yellow('Different')}     : ${different}`);
  console.log(`  ${red('Missing')}       : ${missing}`);
  if (enumDiffs > 0) console.log(`  Enum diffs    : ${enumDiffs}`);

  if (identical === totalTables && enumDiffs === 0) {
    console.log(`\n  ${green(bold('Schemas are identical!'))} `);
  } else {
    console.log(`\n  ${yellow(bold('Schemas have differences.'))} `);
  }
  console.log();
}

function fmtDef(def) {
  if (!def) return '';
  return gray(`type=${def.type} nullable=${def.nullable} default=${def.default ?? 'null'}`);
}

main().catch(err => {
  console.error(red(`\nUnexpected error: ${err.message}`));
  process.exit(1);
});
