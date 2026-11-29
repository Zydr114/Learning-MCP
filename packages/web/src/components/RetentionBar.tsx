import type { FsrsSnapshot } from "@learning-mcp/shared";
import { Box, LinearProgress, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";

export function RetentionBar({
  fsrs,
  compact = false,
}: {
  fsrs: FsrsSnapshot;
  compact?: boolean;
}) {
  const { md3 } = useTheme();

  if (fsrs.forgetting_status === "unlearned") {
    return (
      <Typography variant="caption" color="text.secondary">
        尚未进入 FSRS 记忆调度
      </Typography>
    );
  }

  const pct = Math.round(fsrs.retrievability * 100);
  const barColor =
    fsrs.forgetting_status === "critical"
      ? md3.error
      : fsrs.forgetting_status === "due"
        ? md3.warning
        : fsrs.forgetting_status === "upcoming"
          ? md3.primary
          : md3.success;

  const trackColor = alpha(barColor, 0.16);

  return (
    <Box sx={{ width: "100%" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.5 }}>
        <Typography variant="caption" color="text.secondary">
          记忆留存率
        </Typography>
        <Typography
          variant="caption"
          fontWeight={700}
          sx={{
            fontFamily: '"JetBrains Mono", monospace',
            fontVariantNumeric: "tabular-nums",
            color: barColor,
          }}
        >
          {pct}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          height: compact ? 5 : 7,
          bgcolor: trackColor,
          "& .MuiLinearProgress-bar": {
            bgcolor: barColor,
          },
        }}
      />
      {!compact && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mt: 0.75,
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontVariantNumeric: "tabular-nums" }}
          >
            稳定性 S = {fsrs.stability.toFixed(1)}d · 难度 D = {fsrs.difficulty.toFixed(1)}
          </Typography>
          {fsrs.due && (
            <Typography variant="caption" color="text.secondary">
              下次复习 {new Date(fsrs.due).toLocaleDateString("zh-CN")}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}

/**
 * Clean flat SVG FSRS forgetting curve: R(t) = (1 + t / (9 * S))^-1
 * Strictly MD3 flat tonal styling with zero gradients.
 */
export function DecayCurveSvg({
  stability,
  elapsedDays,
  width = 280,
  height = 92,
}: {
  stability: number;
  elapsedDays: number;
  width?: number;
  height?: number;
}) {
  const { md3 } = useTheme();
  const s = Math.max(0.5, stability);
  const horizon = Math.max(7, Math.ceil(s * 2.5), Math.ceil(elapsedDays + 2));

  const padL = 30;
  const padR = 10;
  const padT = 10;
  const padB = 20;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baseY = height - padB;

  const toX = (day: number) => padL + (Math.min(day, horizon) / horizon) * plotW;
  const toY = (r: number) => padT + (1 - Math.max(0, Math.min(1, r))) * plotH;

  const points: string[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i += 1) {
    const day = (horizon * i) / steps;
    const r = Math.pow(1 + day / (9 * s), -1);
    points.push(`${toX(day).toFixed(1)},${toY(r).toFixed(1)}`);
  }

  const areaPoints = `${padL},${baseY} ${points.join(" ")} ${toX(horizon).toFixed(1)},${baseY}`;

  const curDay = Math.max(0, elapsedDays);
  const curR = Math.pow(1 + curDay / (9 * s), -1);
  const curX = toX(curDay);
  const curY = toY(curR);
  const dotColor = curR < 0.7 ? md3.error : curR < 0.9 ? md3.warning : md3.success;

  const y90 = toY(0.9);
  const y70 = toY(0.7);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="FSRS 遗忘衰减曲线"
      style={{ display: "block", maxWidth: "100%" }}
    >
      {/* Flat tonal area under curve */}
      <polygon points={areaPoints} fill={md3.primary} fillOpacity="0.08" />

      {/* 90% due threshold */}
      <line
        x1={padL}
        y1={y90}
        x2={width - padR}
        y2={y90}
        stroke={md3.outlineVariant}
        strokeDasharray="3 3"
        strokeWidth="1"
      />
      {/* 70% critical threshold */}
      <line
        x1={padL}
        y1={y70}
        x2={width - padR}
        y2={y70}
        stroke={md3.error}
        strokeOpacity="0.4"
        strokeDasharray="3 3"
        strokeWidth="1"
      />
      {/* Baseline */}
      <line
        x1={padL}
        y1={baseY}
        x2={width - padR}
        y2={baseY}
        stroke={md3.outlineVariant}
        strokeWidth="1"
      />
      {/* Y labels */}
      <text
        x={padL - 5}
        y={y90 + 3}
        fontSize="9"
        textAnchor="end"
        fontFamily="JetBrains Mono, monospace"
        fill={md3.onSurfaceVariant}
      >
        90%
      </text>
      <text
        x={padL - 5}
        y={y70 + 3}
        fontSize="9"
        textAnchor="end"
        fontFamily="JetBrains Mono, monospace"
        fill={md3.error}
      >
        70%
      </text>
      {/* X labels */}
      <text
        x={padL}
        y={height - 5}
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
        fill={md3.onSurfaceVariant}
      >
        0d
      </text>
      <text
        x={width - padR}
        y={height - 5}
        fontSize="9"
        textAnchor="end"
        fontFamily="JetBrains Mono, monospace"
        fill={md3.onSurfaceVariant}
      >
        {horizon}d
      </text>
      {/* Curve */}
      <polyline
        fill="none"
        stroke={md3.primary}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(" ")}
      />
      {/* Current point halo + dot */}
      <circle cx={curX} cy={curY} r="7" fill={dotColor} fillOpacity="0.2" />
      <circle
        cx={curX}
        cy={curY}
        r="3.8"
        fill={dotColor}
        stroke={md3.surfaceContainerLowest}
        strokeWidth="1.5"
      />
    </svg>
  );
}
