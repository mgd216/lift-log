"use client";

import React, { useState } from "react";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";

export const QUERY_CACHE_KEY = "liftlog_query_cache_v1";
// 14 days (kept below 2^31 - 1 ms max setTimeout limit to avoid 32-bit timer overflow)
const FOURTEEN_DAYS_MS = 1000 * 60 * 60 * 24 * 14;
const TWO_MINUTES_MS = 1000 * 60 * 2;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Keep persisted cache alive for 14 days for offline PWA usage
        gcTime: FOURTEEN_DAYS_MS,
        // Serve cached data immediately; revalidate in background when stale
        staleTime: TWO_MINUTES_MS,
        networkMode: "offlineFirst",
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        retry: 1,
      },
      mutations: {
        networkMode: "offlineFirst",
        retry: 0,
      },
    },
  });
}

function makePersister() {
  return createSyncStoragePersister({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
    key: QUERY_CACHE_KEY,
    throttleTime: 1000,
  });
}

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);
  const [persister] = useState(makePersister);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: FOURTEEN_DAYS_MS,
        buster: "v1",
        dehydrateOptions: {
          shouldDehydrateQuery: (query) => query.state.status === "success",
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
