import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { LanguageProvider } from "./i18n/LanguageProvider.tsx";
import { ConnectionProvider } from "./features/connection/ConnectionProvider.tsx";
import { MachineProvider } from "./features/machine/MachineProvider.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LanguageProvider>
      <ConnectionProvider>
        <MachineProvider>
          <App />
        </MachineProvider>
      </ConnectionProvider>
    </LanguageProvider>
  </StrictMode>,
);
