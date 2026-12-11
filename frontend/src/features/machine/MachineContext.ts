import { createContext, useContext } from "react";
import type { MachineStatus } from "../../types/machine";

type MachineContextValue = {
  machineStatus: MachineStatus | null;
};

export const MachineContext = createContext<MachineContextValue | undefined>(
  undefined,
);

export function useMachine() {
  const context = useContext(MachineContext);

  if (context === undefined) {
    throw new Error("useMachine must be used within MachineProvider");
  }

  return context;
}
