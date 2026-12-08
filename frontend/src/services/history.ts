import { openDB } from "idb";
import { recordSchema, type SavedRecord } from "../types";
const database = () =>
  openDB("safespace-local", 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("analyses"))
        db.createObjectStore("analyses", { keyPath: "id" });
    },
  });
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
      records: records.sort((a, b) => b.created_at.localeCompare(a.created_at)),
      corrupted,
    };
  } finally {
    db.close();
  }
}
export async function saveRecord(record: SavedRecord) {
  const db = await database();
  try {
    await db.put("analyses", recordSchema.parse(record));
  } finally {
    db.close();
  }
}
export async function deleteRecord(id: string) {
  const db = await database();
  try {
    await db.delete("analyses", id);
  } finally {
    db.close();
  }
}
export async function clearRecords() {
  const db = await database();
  try {
    await db.clear("analyses");
  } finally {
    db.close();
  }
}
export function statistics(records: SavedRecord[]) {
  return {
    total: records.length,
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
