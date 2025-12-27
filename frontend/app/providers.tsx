"use client";

import { CacheProvider } from "@emotion/react";
import createCache from "@emotion/cache";
import { ChakraProvider, extendTheme } from "@chakra-ui/react";
import { ReactNode } from "react";

const emotionCache = createCache({ key: "chakra" });

const theme = extendTheme({
  fonts: {
    heading: "'DM Mono', monospace",
    body: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  },
  styles: {
    global: {
      body: {
        bg: "#0f172a",
        color: "#e2e8f0"
      }
    }
  },
  colors: {
    terminal: {
      green: "#5eead4",
      bg: "#020617"
    }
  }
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <CacheProvider value={emotionCache}>
      <ChakraProvider theme={theme}>{children}</ChakraProvider>
    </CacheProvider>
  );
}
