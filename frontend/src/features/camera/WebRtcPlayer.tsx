import { useEffect, useRef } from "react";

export type WebRtcStats = {
    fps: number | null;
    bitrate: number | null;
    jitter: number | null;
    rtt: number | null;
    packetLoss: number | null;
    width: number | null;
    height: number | null;
};

type WebRtcPlayerProps = {
    url: string;
    onPlaying: () => void;
    onError: () => void;
    onStats: (stats: WebRtcStats) => void;
};

export function WebRtcPlayer({ 
    url,
    onPlaying,
    onError,
    onStats,
}: WebRtcPlayerProps) {
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        const peerConnection = new RTCPeerConnection();

        peerConnection.addTransceiver("video", {
            direction: "recvonly",
        });

        peerConnection.ontrack = (event) => {
            if (videoRef.current) {
                videoRef.current.srcObject = 
                    event.streams[0] ?? new MediaStream([event.track]);
            }
        };
        let cancelled = false;
        let failed = false;

        function handleError() {
            if (cancelled || failed) return;

            failed = true;
            onError();
        }

        peerConnection.onconnectionstatechange = () => {
            const state = peerConnection.connectionState;

            if (state === "failed" || state === "disconnected") {
                handleError();
            }
        };

        let sessionUrl: string | null = null;

        async function connect() {
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);

        await new Promise<void>((resolve) => {
            if (peerConnection.iceGatheringState === "complete") {
            resolve();
            return;
            }

            peerConnection.onicegatheringstatechange = () => {
            if (peerConnection.iceGatheringState === "complete") {
                resolve();
            }
            };
        });

        if (cancelled) return;

        const response = await fetch(url, {
            method: "POST",
            headers: {
            "Content-Type": "application/sdp",
            },
            body: peerConnection.localDescription?.sdp,
        });

        if (!response.ok) {
            throw new Error(`WHEP error: ${response.status}`);
        }

        const location = response.headers.get("Location");

        if (location) {
            sessionUrl = new URL(location, url).href;
        }

        if (cancelled) {
            if (sessionUrl) {
            await fetch(sessionUrl, { method: "DELETE" });
            }
            return;
        }

        const answer = await response.text();

        if (!cancelled) {
            await peerConnection.setRemoteDescription({
            type: "answer",
            sdp: answer,
            });
        }
        }

        let lastFramesDecoded = 0;
        let lastFrameTime = performance.now();

        let previousBytes = 0;
        let previousTimestamp = 0;
        let previousReportId = "";

        const frameWatchdog = setInterval(async () => {
            if (cancelled || failed) return;

            try {
                const stats = await peerConnection.getStats();

                if (cancelled || failed) return;

                stats.forEach((report) => {
                    if (
                        report.type === "inbound-rtp" &&
                        report.kind === "video" &&
                        typeof report.framesDecoded === "number"
                    ) {
                        if (report.framesDecoded !== lastFramesDecoded) {
                            lastFramesDecoded = report.framesDecoded;
                            lastFrameTime = performance.now();
                        }

                        let bitrate: number | null = null;

                        const elapsed = (report.timestamp - previousTimestamp) / 1000;

                        if (
                            previousReportId === report.id &&
                            elapsed > 0 &&
                            report.bytesReceived >= previousBytes
                        ) {
                            bitrate = 
                                ((report.bytesReceived - previousBytes) * 8) /
                                elapsed / 1_000_000; // Convert to Mbps
                        }
                        
                        previousBytes = report.bytesReceived;
                        previousTimestamp = report.timestamp;
                        previousReportId = report.id;

                        const received = report.packetsReceived;
                        const lost = Math.max(0, report.packetsLost);
                        const total = received + lost;

                        const transport = stats.get(report.transportId);
                        const candidatePair = stats.get(
                            transport?.selectedCandidatePairId
                        );

                        onStats({
                            fps: report.framesPerSecond ?? null,
                            bitrate,
                            jitter: report.jitter != null
                                ? report.jitter * 1000
                                : null,
                            rtt: candidatePair?.currentRoundTripTime != null
                                ? candidatePair.currentRoundTripTime * 1000
                                : null,
                            packetLoss: total > 0 ? (lost / total) * 100 : null,
                            width: report.frameWidth ?? null,
                            height: report.frameHeight ?? null,
                        });
                    }
                });

                if (
                    lastFramesDecoded > 0 &&
                    performance.now() - lastFrameTime > 5000
                ) {
                    console.warn("Video stream frozen");
                    handleError();
                }
            } catch (error) {
                if (!cancelled) console.error(error);
            }
        }, 1000);

        connect().catch((error) => {
            console.error(error);
            handleError();
        });

        return () => {
            cancelled = true;
            clearInterval(frameWatchdog);
            peerConnection.close();

            if (sessionUrl) {
                fetch(sessionUrl, { method: "DELETE" }).catch(console.error);
            }
        };
    }, [url, onError, onStats]);

    return (
        <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            onPlaying={onPlaying}
            className="h-full w-full object-contain"
        />
    );
}