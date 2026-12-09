import { openDB } from "idb";
import { recordSchema, type SavedRecord } from "../types";
import { demoRecords } from "./demo";
export const HISTORY_CHANGED = "safespace:history-changed";
export const HISTORY_CHANNEL = "safespace-history";
const database = () => {
  const connection = openDB("safespace-local", 2, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("analyses"))
        db.createObjectStore("analyses", { keyPath: "id" });
      if (!db.objectStoreNames.contains("settings"))
        db.createObjectStore("settings");
    },
    blocking() {
      void connection.then((db) => db.close());
    },
  });
  return connection;
};
function changed() {
  window.dispatchEvent(new Event(HISTORY_CHANGED));
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(HISTORY_CHANNEL);
      channel.postMessage("changed");
      channel.close();
    }
  } catch {
    /* Storage succeeded; restricted cross-tab messaging must not undo it. */
  }
}
export async function historySettings() {
  const db = await database();
  try {
    return { autoSave: (await db.get("settings", "autoSave")) === true };
  } finally {
    db.close();
  }
}
export async function setAutoSave(enabled: boolean) {
  const db = await database();
  try {
    await db.put("settings", enabled, "autoSave");
  } finally {
    db.close();
  }
  changed();
}
export async function ensureDemoRecords() {
  const db = await database();
  try {
    const tx = db.transaction(["analyses", "settings"], "readwrite");
    if (!(await tx.objectStore("settings").get("demoInitialized"))) {
      if ((await tx.objectStore("analyses").count()) === 0) {
        for (const record of demoRecords())
          await tx.objectStore("analyses").put(recordSchema.parse(record));
      }
      await tx.objectStore("settings").put(true, "demoInitialized");
    }
    await tx.done;
  } finally {
    db.close();
  }
}
export async function addDemoRecords() {
  const db = await database();
  try {
    const tx = db.transaction(["analyses", "settings"], "readwrite");
    for (const record of demoRecords()) {
      if (!(await tx.objectStore("analyses").get(record.id)))
        await tx.objectStore("analyses").put(recordSchema.parse(record));
    }
    await tx.objectStore("settings").put(true, "demoInitialized");
    await tx.done;
  } finally {
    db.close();
  }
  changed();
}
export async function loadRecords() {
  const db = await database();
  try {
    const values: unknown[] = await db.getAll("analyses");
    const records: SavedRecord[] = [];
    let corrupted = 0;
    for (const value of values) {
      const parsed = recordSchema.safeParse(value);
      if (parsed.success) records.push(parsed.data);
      else corrupted++;
    }
    return {
      records: records.sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
      ),
      corrupted,
    };
  } finally {
    db.close();
  }
}
export async function saveRecord(record: SavedRecord, autoOnly = false) {
  const validated = recordSchema.parse(record);
  const db = await database();
  try {
    const tx = db.transaction(["analyses", "settings"], "readwrite");
    if (
      autoOnly &&
      (await tx.objectStore("settings").get("autoSave")) !== true
    ) {
      await tx.done;
      return false;
    }
    await tx.objectStore("analyses").put(validated);
    await tx.done;
  } finally {
    db.close();
  }
  changed();
  return true;
}
export async function deleteRecord(id: string) {
  const db = await database();
  try {
    await db.delete("analyses", id);
  } finally {
    db.close();
  }
  changed();
}
export async function clearRecords() {
  const db = await database();
  try {
    const tx = db.transaction(["analyses", "settings"], "readwrite");
    await tx.objectStore("analyses").clear();
    await tx.objectStore("settings").put(true, "demoInitialized");
    await tx.objectStore("settings").put(false, "autoSave");
    await tx.done;
  } finally {
    db.close();
  }
  changed();
}
export async function removeDemoRecords() {
  const db = await database();
  try {
    const tx = db.transaction(["analyses", "settings"], "readwrite");
    let cursor = await tx.objectStore("analyses").openCursor();
    while (cursor) {
      if (cursor.value.source === "demo") await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.objectStore("settings").put(true, "demoInitialized");
    await tx.done;
  } finally {
    db.close();
  }
  changed();
}
export function statistics(records: SavedRecord[]) {
  return {
    total: records.length,
    personal: records.filter((r) => r.source !== "demo").length,
    demo: records.filter((r) => r.source === "demo").length,
    categories: Object.entries(
      records.reduce<Record<string, number>>((acc, r) => {
        acc[r.result.primary_category] =
          (acc[r.result.primary_category] || 0) + 1;
        return acc;
      }, {}),
    ),
    risks: Object.entries(
      records.reduce<Record<string, number>>((acc, r) => {
        acc[r.result.risk_level] = (acc[r.result.risk_level] || 0) + 1;
        return acc;
      }, {}),
    ),
    days: Object.entries(
      records.reduce<Record<string, number>>((acc, r) => {
        const day = new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Asia/Qyzylorda",
        }).format(new Date(r.created_at));
        acc[day] = (acc[day] || 0) + 1;
        return acc;
      }, {}),
    ).sort(([a], [b]) => a.localeCompare(b)),
  };
}
