import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ensureDemoRecords,
  loadRecords,
  historySettings,
  HISTORY_CHANGED,
  HISTORY_CHANNEL,
} from "./history";

export function useHistory() {
  return useQuery({
    queryKey: ["history"],
    queryFn: async () => {
      await ensureDemoRecords();
      return loadRecords();
    },
  });
}
export function useHistorySettings() {
  return useQuery({ queryKey: ["history-settings"], queryFn: historySettings });
}
export function useHistorySync() {
  const cache = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      void cache.invalidateQueries({ queryKey: ["history"] });
      void cache.invalidateQueries({ queryKey: ["history-settings"] });
    };
    window.addEventListener(HISTORY_CHANGED, refresh);
    window.addEventListener("focus", refresh);
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined")
        channel = new BroadcastChannel(HISTORY_CHANNEL);
    } catch {
      /* Focus refresh remains available. */
    }
    if (channel) channel.onmessage = refresh;
    return () => {
      window.removeEventListener(HISTORY_CHANGED, refresh);
      window.removeEventListener("focus", refresh);
      channel?.close();
    };
  }, [cache]);
}
