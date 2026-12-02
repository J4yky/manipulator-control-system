import { useState, type ReactNode } from "react";
import { CameraContext, type CameraState } from "./CameraContext";

export function CameraProvider({ children }: { children: ReactNode }) {
    const [cameraState, setCameraState] = useState<CameraState>("disconnected");

    return (
        <CameraContext.Provider value={{ cameraState, setCameraState }}>
            {children}
        </CameraContext.Provider>
    );
}