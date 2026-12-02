import { useState, useEffect, useCallback } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import {
  ArrowPathIcon,
  VideoCameraSlashIcon,
} from "@heroicons/react/24/outline";
import { Button } from "../../components/ui/Button";
import { WebRtcPlayer, type WebRtcStats } from "./WebRtcPlayer";
import { CameraStats } from "./CameraStats";

type CameraState = 
  | "disconnected"
  | "connecting"
  | "streaming"
  | "reconnecting";

export function CameraPanel() {
  const { t } = useLanguage();
  const [cameraState, setCameraState] = useState<CameraState>("disconnected");
  const [cameraStats, setCameraStats] = useState<WebRtcStats | null>(null);

  const handleCameraStats = useCallback((stats: WebRtcStats) => {
    setCameraStats(stats);
  }, []);

  const handleCameraError = useCallback(() => {
    setCameraStats(null);
    setCameraState("reconnecting");
  }, []);

  useEffect(() => {
    if (cameraState !== "reconnecting") return;

    const timer = setTimeout(() => {
      setCameraState("connecting");
    }, 3000);

    return () => clearTimeout(timer);
  }, [cameraState]);

  useEffect(() => {
    if (cameraState !== "connecting") return;

    const timer = setTimeout(handleCameraError, 10000);

    return () => clearTimeout(timer);
  }, [cameraState, handleCameraError]);

  function renderCameraContent() {
    if (cameraState === "reconnecting") {
      return (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2">
          <ArrowPathIcon className="size-8 animate-spin text-yellow-400" />
          <span className="text-sm font-semibold">
            Reconnecting...
          </span>
        </div>
      );
    }

    if (cameraState === "connecting" || cameraState === "streaming") {
      return (
        <div className="relative aspect-video w-full overflow-hidden rounded-md bg-black">
          <WebRtcPlayer
            url="http://192.168.1.20:8889/camera/whep"
            onPlaying={handleCameraPlaying}
            onError={handleCameraError}
            onStats={handleCameraStats}
          />
          {cameraState === "connecting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900">
              <ArrowPathIcon className="size-8 animate-spin text-blue-400" />
              <span>{t("cameraConnecting")}</span>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex min-h-32 flex-col items-center justify-center gap-2">
        <VideoCameraSlashIcon
          aria-hidden="true"
          className="size-8 text-slate-500"
        />
        <span className="text-sm font-semibold">{t("cameraDisconnected")}</span>
      </div>
    );
  }

  function toggleCamera() {
    setCameraStats(null);

    setCameraState(
      cameraState === "disconnected" 
        ? "connecting" 
        : "disconnected"
    );
  }

  function handleCameraPlaying() {
    setCameraState("streaming");
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{t("cameraPreview")}</h2>
        <Button onClick={toggleCamera}>
          {cameraState === "disconnected" ? "Connect" : "Disconnect"}
        </Button>
      </div>
      <div className="flex flex-col items-center justify-center gap-2">
        <div
          className={`w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-4 transition-[max-height] duration-300 ease-out ${
            cameraState !== "disconnected" ? "max-h-150" : "max-h-40"
          }`}
        >
          {renderCameraContent()}
        </div>
        {cameraState === "streaming" && cameraStats && (
          <CameraStats stats={cameraStats} />
        )}
      </div>
    </div>
  );
}
