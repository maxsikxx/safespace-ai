import { beforeEach, describe, expect, it } from "vitest";
import { openDB, deleteDB } from "idb";
import {
  clearRecords,
  deleteRecord,
  loadRecords,
  saveRecord,
  statistics,
  ensureDemoRecords,
  addDemoRecords,
  removeDemoRecords,
  setAutoSave,
  historySettings,
} from "../src/services/history";
import { record } from "./fixtures";
import { reflect } from "../src/features/assessment/logic";
beforeEach(async () => clearRecords());
describe("explicit local history", () => {
  it("migrates old browser records without losing them", async () => {
    await deleteDB("safespace-local");
    const old = await openDB("safespace-local", 1, {
      upgrade(db) {
        db.createObjectStore("analyses", { keyPath: "id" });
      },
    });
    await old.put("analyses", record);
    old.close();
    expect((await loadRecords()).records.map((r) => r.id)).toEqual([record.id]);
    await ensureDemoRecords();
    expect((await loadRecords()).records).toHaveLength(1);
    expect((await historySettings()).autoSave).toBe(false);
  });
  it("initializes examples once, separates counts and keeps deletion persistent", async () => {
    await deleteDB("safespace-local");
    await Promise.all([ensureDemoRecords(), ensureDemoRecords()]);
    await addDemoRecords();
    expect((await loadRecords()).records).toHaveLength(6);
    await saveRecord(record);
    expect(statistics((await loadRecords()).records)).toMatchObject({
      total: 7,
      personal: 1,
      demo: 6,
    });
    await removeDemoRecords();
    await ensureDemoRecords();
    expect((await loadRecords()).records.map((r) => r.id)).toEqual([record.id]);
    await clearRecords();
    await ensureDemoRecords();
    expect((await loadRecords()).records).toHaveLength(0);
  });
  it("autosaves only with active consent and repeat writes do not duplicate", async () => {
    expect(await saveRecord(record, true)).toBe(false);
    await setAutoSave(true);
    expect(await saveRecord(record, true)).toBe(true);
    await saveRecord(record, true);
    expect((await loadRecords()).records).toHaveLength(1);
    await clearRecords();
    expect((await historySettings()).autoSave).toBe(false);
    expect(await saveRecord(record, true)).toBe(false);
    expect((await loadRecords()).records).toHaveLength(0);
  });
  it("starts empty and saves only requested records", async () => {
    expect((await loadRecords()).records).toHaveLength(0);
    await saveRecord(record);
    expect((await loadRecords()).records[0].excerpt).toBe("");
  });
  it("deletion immediately changes derived statistics", async () => {
    await saveRecord(record);
    expect(statistics((await loadRecords()).records).total).toBe(1);
    await deleteRecord(record.id);
    expect(statistics((await loadRecords()).records).total).toBe(0);
  });
  it("isolates corrupted records without crashing", async () => {
    const db = await openDB("safespace-local", 2);
    await db.put("analyses", { id: "broken", schema_version: 999 });
    db.close();
    const data = await loadRecords();
    expect(data.records).toHaveLength(0);
    expect(data.corrupted).toBe(1);
  });
  it("groups in Kazakhstan time and never invents counts", () => {
    const data = statistics([
      record,
      { ...record, id: "second", created_at: "2026-12-08T21:00:00.000Z" },
    ]);
    expect(data.total).toBe(2);
    expect(data.days).toEqual([
      ["2026-12-08", 1],
      ["2026-12-09", 1],
    ]);
    expect(data.categories).toEqual([["harassment", 2]]);
  });
});
describe("non-clinical reflection", () => {
  it("does not interpret skipped answers as reassurance", () => {
    const data = reflect([null, null, null, null, null, null, null]);
    expect(data.incomplete).toBe(true);
    expect(data.answered).toBe(0);
    expect(data.topics).toHaveLength(0);
  });
  it("maps selected concerns to topics without a score", () => {
    const data = reflect([0, 1, 0, 2, 0, 0, 2]);
    expect(data.topics.map((t) => t.id)).toEqual(["social", "words", "safety"]);
    expect(data.immediateSafety).toBe(true);
    expect(data).not.toHaveProperty("score");
  });
});
