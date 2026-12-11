import { useEffect, useRef, useState, type ReactNode } from "react";
import { CameraContext, type CameraState } from "./CameraContext";
import { addLog } from "../logs/logsStore";

export function CameraProvider({ children }: { children: ReactNode }) {
  const [cameraState, setCameraState] = useState<CameraState>("disconnected");

  const lastCameraState = useRef(cameraState);

  useEffect(() => {
    if (lastCameraState.current === cameraState) {
      return;
    }

    addLog(
      cameraState === "disconnected" || cameraState === "reconnecting"
        ? "warning"
        : "info",
      "CAMERA",
      `Camera: ${cameraState}`,
    );

    lastCameraState.current = cameraState;
  }, [cameraState]);

  return (
    <CameraContext.Provider value={{ cameraState, setCameraState }}>
      {children}
    </CameraContext.Provider>
  );
}
