import { useEffect, useState, type ReactNode } from "react";
import type { MachineStatus, HomingState } from "../../types/machine";
import {
  setMachineStatusListener,
  setHomingStateListener,
} from "../../services/websocket";
import { MachineContext } from "./MachineContext";

type MachineProviderProps = {
  children: ReactNode;
};

export function MachineProvider({ children }: MachineProviderProps) {
  const [machineStatus, setMachineStatus] = useState<MachineStatus | null>(
    null,
  );
  const [homingState, setHomingState] = useState<HomingState | null>(null);

  useEffect(() => {
    let staleTimer: ReturnType<typeof setTimeout>;

    setMachineStatusListener((status) => {
      clearTimeout(staleTimer);
      setMachineStatus(status);

      if (status !== null) {
        staleTimer = setTimeout(() => {
          setMachineStatus(null);
        }, 6000);
      }
    });

    setHomingStateListener(setHomingState);

    return () => {
      clearTimeout(staleTimer);
      setMachineStatusListener(null);
      setHomingStateListener(null);
    };
  }, []);

  return (
    <MachineContext.Provider value={{ machineStatus, homingState }}>
      {children}
    </MachineContext.Provider>
  );
}
