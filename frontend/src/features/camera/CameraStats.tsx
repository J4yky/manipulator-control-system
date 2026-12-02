import type { WebRtcStats } from "./WebRtcPlayer";

type StatTileProps = {
    label: string;
    value: string;
    unit?: string;
};

type CameraStatsProps = {
    stats: WebRtcStats;
};

function StatTile({ label, value, unit }: StatTileProps) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-800 p-3">
      <span className="text-sm text-slate-400">
        {label}
      </span>

      <p className="mt-1 text-xl font-semibold tabular-nums">
        {value}
        {unit && (
          <span className="ml-1 text-xs text-slate-400">
            {unit}
          </span>
        )}
      </p>
    </div>
  );
}

export function CameraStats({ stats }: CameraStatsProps) {
  return (
    <div className="grid w-full grid-cols-2 gap-3 xl:grid-cols-3">
      <StatTile
        label="FPS"
        value={stats.fps?.toFixed(0) ?? "-"}
        unit="fps"
      />

      <StatTile
        label="Bitrate"
        value={stats.bitrate?.toFixed(2) ?? "-"}
        unit="Mb/s"
      />

      <StatTile
        label="Resolution"
        value={
          stats.width && stats.height
            ? `${stats.width} x ${stats.height}`
            : "—"
        }
      />

      <StatTile
        label="Jitter"
        value={stats.jitter?.toFixed(2) ?? "-"}
        unit="ms"
      />

      <StatTile
        label="RTT"
        value={stats.rtt?.toFixed(2) ?? "-"}
        unit="ms"
      />

      <StatTile
        label="Packet loss"
        value={stats.packetLoss?.toFixed(2) ?? "-"}
        unit="%"
      />
    </div>
  );
}

