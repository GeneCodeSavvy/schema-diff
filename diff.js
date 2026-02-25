/**
 * Compares two schemas and returns a structured diff result.
 */
export function compareSchemas(schemaA, schemaB, labelA = 'DB A', labelB = 'DB B') {
  const diff = {
    tables: diffTables(schemaA, schemaB, labelA, labelB),
    enums: diffEnums(schemaA, schemaB, labelA, labelB),
  };
  return diff;
}

function diffTables(schemaA, schemaB, labelA, labelB) {
  const allTables = new Set([...schemaA.tables, ...schemaB.tables]);
  const result = {};

  for (const table of [...allTables].sort()) {
    const inA = schemaA.tables.includes(table);
    const inB = schemaB.tables.includes(table);

    if (!inA) {
      result[table] = { status: 'missing_in_a', label: labelA };
      continue;
    }
    if (!inB) {
      result[table] = { status: 'missing_in_b', label: labelB };
      continue;
    }

    const colDiff = diffColumns(
      schemaA.columns[table] || {},
      schemaB.columns[table] || {},
      labelA,
      labelB
    );
    const idxDiff = diffIndexes(
      schemaA.indexes[table] || {},
      schemaB.indexes[table] || {},
      labelA,
      labelB
    );
    const fkDiff = diffForeignKeys(
      schemaA.foreignKeys[table] || {},
      schemaB.foreignKeys[table] || {},
      labelA,
      labelB
    );

    const hasChanges =
      Object.keys(colDiff).length > 0 ||
      Object.keys(idxDiff).length > 0 ||
      Object.keys(fkDiff).length > 0;

    result[table] = {
      status: hasChanges ? 'different' : 'identical',
      columns: colDiff,
      indexes: idxDiff,
      foreignKeys: fkDiff,
    };
  }

  return result;
}

function diffColumns(colsA, colsB, labelA, labelB) {
  const allCols = new Set([...Object.keys(colsA), ...Object.keys(colsB)]);
  const diff = {};

  for (const col of [...allCols].sort()) {
    const a = colsA[col];
    const b = colsB[col];

    if (!a) {
      diff[col] = { status: 'missing_in_a', label: labelA, definition: b };
      continue;
    }
    if (!b) {
      diff[col] = { status: 'missing_in_b', label: labelB, definition: a };
      continue;
    }

    const changes = {};
    for (const key of ['type', 'nullable', 'default', 'maxLength', 'precision', 'scale']) {
      const av = a[key] ?? null;
      const bv = b[key] ?? null;
      if (String(av) !== String(bv)) {
        changes[key] = { [labelA]: av, [labelB]: bv };
      }
    }

    if (Object.keys(changes).length > 0) {
      diff[col] = { status: 'changed', changes };
    }
  }

  return diff;
}

function diffIndexes(idxA, idxB, labelA, labelB) {
  const all = new Set([...Object.keys(idxA), ...Object.keys(idxB)]);
  const diff = {};

  for (const idx of [...all].sort()) {
    const a = idxA[idx];
    const b = idxB[idx];

    if (!a) {
      diff[idx] = { status: 'missing_in_a', label: labelA, definition: b };
      continue;
    }
    if (!b) {
      diff[idx] = { status: 'missing_in_b', label: labelB, definition: a };
      continue;
    }

    const changes = {};
    if (a.unique !== b.unique) changes.unique = { [labelA]: a.unique, [labelB]: b.unique };
    if (JSON.stringify(a.columns) !== JSON.stringify(b.columns))
      changes.columns = { [labelA]: a.columns, [labelB]: b.columns };

    if (Object.keys(changes).length > 0) {
      diff[idx] = { status: 'changed', changes };
    }
  }

  return diff;
}

function diffForeignKeys(fkA, fkB, labelA, labelB) {
  const all = new Set([...Object.keys(fkA), ...Object.keys(fkB)]);
  const diff = {};

  for (const fk of [...all].sort()) {
    const a = fkA[fk];
    const b = fkB[fk];

    if (!a) {
      diff[fk] = { status: 'missing_in_a', label: labelA, definition: b };
      continue;
    }
    if (!b) {
      diff[fk] = { status: 'missing_in_b', label: labelB, definition: a };
      continue;
    }

    const changes = {};
    for (const key of ['column', 'references', 'onUpdate', 'onDelete']) {
      if (a[key] !== b[key]) changes[key] = { [labelA]: a[key], [labelB]: b[key] };
    }

    if (Object.keys(changes).length > 0) {
      diff[fk] = { status: 'changed', changes };
    }
  }

  return diff;
}

function diffEnums(schemaA, schemaB, labelA, labelB) {
  const all = new Set([...Object.keys(schemaA.enums), ...Object.keys(schemaB.enums)]);
  const diff = {};

  for (const e of [...all].sort()) {
    const a = schemaA.enums[e];
    const b = schemaB.enums[e];

    if (!a) {
      diff[e] = { status: 'missing_in_a', label: labelA, values: b };
      continue;
    }
    if (!b) {
      diff[e] = { status: 'missing_in_b', label: labelB, values: a };
      continue;
    }

    if (JSON.stringify(a) !== JSON.stringify(b)) {
      diff[e] = {
        status: 'changed',
        changes: { [labelA]: a, [labelB]: b },
      };
    }
  }

  return diff;
}
