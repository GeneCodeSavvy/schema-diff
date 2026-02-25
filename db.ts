/**
 * One-off migration: for each canvas state (all users), for every node,
 * move any top-level data keys that correspond to userInputFields into
 * data.runParams. Leaves other data keys and runParams values unchanged.
 *
 * Run: npx tsx db.ts
 */

import pg from "pg";

const { Client } = pg;

/**
 * Map node type -> userInputField ids (from each node's userInputFields in the web app).
 * These are the keys that may exist at top-level in node.data and should live in runParams.
 */
const USER_INPUT_FIELD_IDS_BY_TYPE: Record<string, string[]> = {
  textInput: ["value"],
  llm: ["systemPrompt"],
  image: ["aspectRatio", "model"],
  video: ["aspectRatio", "resolution", "model"],
  crawler: [],
  audioTTS: ["voices"],
  parser: [],
  fileUpload: [],
  engine: [
    "selectedNode",
    "systemPrompt",
    "voices",
    "aspectRatio",
    "model",
    "resolution",
  ],
  characterImage: [],
  characterfy: [],
};

type State = {
  nodes?: Array<{ type?: string; data?: Record<string, unknown> }>;
  edges?: unknown[];
};

function migrateState(state: State): { updated: boolean; state: State } {
  const nodes = state.nodes ?? [];
  let updated = false;

  const newNodes = nodes.map((node) => {
    const type = node.type ?? "";
    const fieldIds = USER_INPUT_FIELD_IDS_BY_TYPE[type] ?? [];
    if (!fieldIds.length || !node.data) return node;

    const data = node.data as Record<string, unknown>;
    const runParams = { ...(data.runParams as Record<string, unknown> | undefined) };
    const newData = { ...data };

    for (const id of fieldIds) {
      if (!(id in newData)) continue;
      const value = newData[id];
      delete newData[id];
      (runParams as Record<string, unknown>)[id] = value;
    }

    // Ensure runParams exists for every node type that has userInputFields
    newData.runParams = runParams;
    updated = true;
    return { ...node, data: newData };
  });

  if (!updated) return { updated: false, state };
  return { updated: true, state: { ...state, nodes: newNodes } };
}

async function main() {
  await client.connect();

  const { rows: canvases } = await client.query<{ id: string; state: unknown }>(
    `SELECT id, state FROM canvas_states`
  );

  console.log(`Found ${canvases.length} canvas state(s) across all users`);

  for (const canvas of canvases) {
    const raw = canvas.state as unknown;
    if (!raw || typeof raw !== "object" || !("nodes" in raw)) {
      console.log(`Canvas ${canvas.id}: no nodes in state, skipping`);
      continue;
    }

    const { updated, state: newState } = migrateState(raw as State);
    if (!updated) {
      console.log(`Canvas ${canvas.id}: no userInputField keys to move, skipping`);
      continue;
    }

    await client.query(
      `UPDATE canvas_states SET state = $1 WHERE id = $2`,
      [JSON.stringify(newState), canvas.id]
    );
    console.log(`Canvas ${canvas.id}: updated (moved userInputField keys into runParams)`);
  }

  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => client.end());
