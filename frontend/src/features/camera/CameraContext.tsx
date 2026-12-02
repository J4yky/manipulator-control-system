import { createContext, useContext } from "react";
import type { Dispatch, SetStateAction } from "react";

export type CameraState = 
    | "disconnected"
    | "connecting"
    | "streaming"
    | "reconnecting";

type CameraContextType = {
    cameraState: CameraState;
    setCameraState: Dispatch<SetStateAction<CameraState>>;
};

export const CameraContext =  createContext<CameraContextType | null>(null);

export function useCamera() {
    const context = useContext(CameraContext);

    if (!context) {
        throw new Error("useCamera must be used within CameraProvider");
    }

    return context;
}