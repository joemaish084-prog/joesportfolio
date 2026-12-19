import { useState, type ReactNode } from "react";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function HubQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    mutationCache: new MutationCache({
      onMutate: () => {
        if (!navigator.onLine) throw new Error("You’re offline. Reconnect before saving.");
      },
    }),
    defaultOptions: { mutations: { networkMode: "always", retry: false } },
  }));

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
