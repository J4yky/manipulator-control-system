import { useEffect, useState, type ReactNode } from "react";
import type { MachineStatus } from "../../types/machine";
import { setMachineStatusListener } from "../../services/websocket";
import { MachineContext } from "./MachineContext";

type MachineProviderProps = {
  children: ReactNode;
};

export function MachineProvider({ children }: MachineProviderProps) {
  const [machineStatus, setMachineStatus] = useState<MachineStatus | null>(
    null,
  );

  useEffect(() => {
    setMachineStatusListener(setMachineStatus);

    return () => {
      setMachineStatusListener(null);
    };
  }, []);

  return (
    <MachineContext.Provider value={{ machineStatus }}>
      {children}
    </MachineContext.Provider>
  );
}
