import dagre from "@dagrejs/dagre";
import {
  type DagEdge,
  type DagNodeDetail,
  type MasteryThreshold,
  meetsMasteryThreshold,
} from "@learning-mcp/shared";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import SwapVertIcon from "@mui/icons-material/SwapVert";
import { Box, LinearProgress, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  type Edge as FlowEdge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";

interface DagCardData extends Record<string, unknown> {
  node: DagNodeDetail;
  threshold: MasteryThreshold;
  selected: boolean;
  direction: "TB" | "LR";
}

const NODE_WIDTH = 256;
const NODE_HEIGHT = 112;

function DagNodeCard({ data }: NodeProps<Node<DagCardData>>) {
  const { md3 } = useTheme();
  const { node, threshold, selected, direction } = data;

  const passedKps = node.knowledge_points.filter((kp) =>
    meetsMasteryThreshold(kp.mastery_level, threshold),
  ).length;
  const totalKps = node.knowledge_points.length;
  const kpPct = totalKps > 0 ? Math.round((passedKps / totalKps) * 100) : 0;

  const statusStyles = {
    locked: {
      bg: md3.surfaceContainer,
      border: md3.outlineVariant,
      fg: md3.onSurfaceVariant,
      accent: md3.outline,
      icon: <LockOutlinedIcon sx={{ fontSize: 18, color: md3.outline }} />,
    },
    available: {
      bg: md3.surfaceContainerLowest,
      border: md3.outlineVariant,
      fg: md3.onSurface,
      accent: md3.primary,
      icon: <RadioButtonUncheckedIcon sx={{ fontSize: 18, color: md3.primary }} />,
    },
    in_progress: {
      bg: md3.primaryContainer,
      border: alpha(md3.primary, 0.55),
      fg: md3.onPrimaryContainer,
      accent: md3.primary,
      icon: <PlayCircleOutlineIcon sx={{ fontSize: 18, color: md3.onPrimaryContainer }} />,
    },
    completed: {
      bg: md3.successContainer,
      border: alpha(md3.success, 0.55),
      fg: md3.onSuccessContainer,
      accent: md3.success,
      icon: <CheckCircleOutlineIcon sx={{ fontSize: 18, color: md3.onSuccessContainer }} />,
    },
  }[node.status];

  const isHorizontal = direction === "LR";

  return (
    <Box
      sx={{
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,
        p: 1.75,
        borderRadius: md3.shape.medium,
        bgcolor: statusStyles.bg,
        color: statusStyles.fg,
        border: `1.5px solid ${selected ? md3.primary : statusStyles.border}`,
        boxShadow: selected
          ? `0 0 0 2.5px ${alpha(md3.primary, 0.28)}, ${md3.elevation.level2}`
          : md3.elevation.level1,
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 1.25,
        transition: "box-shadow 150ms ease, border-color 150ms ease",
        "&:hover": {
          boxShadow: selected
            ? `0 0 0 2.5px ${alpha(md3.primary, 0.34)}, ${md3.elevation.level2}`
            : md3.elevation.level2,
        },
      }}
    >
      <Handle
        type="target"
        position={isHorizontal ? Position.Left : Position.Top}
        style={{ background: md3.outline, width: 7, height: 7, border: "none" }}
      />

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <Box sx={{ mt: 0.2, flexShrink: 0 }}>{statusStyles.icon}</Box>
        <Typography
          variant="subtitle2"
          sx={{
            fontWeight: 600,
            lineHeight: 1.35,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {node.title}
        </Typography>
      </Box>

      <Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 0.6,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              opacity: 0.88,
              fontFamily: '"JetBrains Mono", monospace',
              fontVariantNumeric: "tabular-nums",
            }}
          >
            知识点 {passedKps}/{totalKps}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.78 }}>
            约 {node.estimated_minutes} min
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={kpPct}
          sx={{
            height: 4,
            bgcolor: alpha(statusStyles.accent, 0.2),
            "& .MuiLinearProgress-bar": {
              bgcolor: statusStyles.accent,
            },
          }}
        />
      </Box>

      <Handle
        type="source"
        position={isHorizontal ? Position.Right : Position.Bottom}
        style={{ background: md3.outline, width: 7, height: 7, border: "none" }}
      />
    </Box>
  );
}

const nodeTypes = { dagNode: DagNodeCard };

interface DagGraphProps {
  nodes: DagNodeDetail[];
  edges: DagEdge[];
  threshold: MasteryThreshold;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

export function DagGraph({
  nodes,
  edges,
  threshold,
  selectedNodeId,
  onSelectNode,
}: DagGraphProps) {
  const { md3 } = useTheme();
  const [direction, setDirection] = useState<"TB" | "LR">("LR");

  const { flowNodes, flowEdges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({
      rankdir: direction,
      nodesep: 44,
      ranksep: 78,
      marginx: 28,
      marginy: 28,
    });

    for (const n of nodes) {
      g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    }
    for (const e of edges) {
      g.setEdge(e.from_node_id, e.to_node_id);
    }

    dagre.layout(g);

    const fNodes: Node<DagCardData>[] = nodes.map((n) => {
      const pos = g.node(n.id) ?? { x: 0, y: 0 };
      return {
        id: n.id,
        type: "dagNode",
        position: {
          x: pos.x - NODE_WIDTH / 2,
          y: pos.y - NODE_HEIGHT / 2,
        },
        data: {
          node: n,
          threshold,
          selected: n.id === selectedNodeId,
          direction,
        },
        draggable: false,
      };
    });

    const nodeStatusMap = new Map(nodes.map((n) => [n.id, n.status]));
    const fEdges: FlowEdge[] = edges.map((e) => {
      const fromDone = nodeStatusMap.get(e.from_node_id) === "completed";
      const strokeColor = fromDone ? md3.success : md3.outline;
      return {
        id: `${e.from_node_id}->${e.to_node_id}`,
        source: e.from_node_id,
        target: e.to_node_id,
        type: "smoothstep",
        style: {
          stroke: strokeColor,
          strokeWidth: fromDone ? 2 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
          width: 15,
          height: 15,
        },
      };
    });

    return { flowNodes: fNodes, flowEdges: fEdges };
  }, [nodes, edges, threshold, selectedNodeId, direction, md3]);

  const legendItems = [
    { label: "未解锁", color: md3.outline },
    { label: "可学习", color: md3.secondary },
    { label: "学习中", color: md3.primary },
    { label: "已完成", color: md3.success },
  ];

  return (
    <Box
      sx={{
        position: "relative",
        height: "clamp(500px, calc(100vh - 290px), 700px)",
        borderRadius: md3.shape.large,
        overflow: "hidden",
        bgcolor: md3.surfaceContainerLow,
        border: `1px solid ${md3.outlineVariant}`,
        "& .react-flow__controls": {
          boxShadow: md3.elevation.level1,
          borderRadius: md3.shape.medium,
          overflow: "hidden",
          border: `1px solid ${md3.outlineVariant}`,
        },
        "& .react-flow__controls-button": {
          backgroundColor: md3.surfaceContainerLowest,
          color: md3.onSurface,
          borderBottom: `1px solid ${md3.outlineVariant}`,
          fill: md3.onSurface,
          width: 30,
          height: 30,
          "&:hover": {
            backgroundColor: md3.surfaceContainerHigh,
          },
          "& svg": {
            fill: md3.onSurface,
          },
        },
      }}
    >
      {/* Floating Compact Legend Pill (Top-Left) */}
      <Box
        sx={{
          position: "absolute",
          top: 14,
          left: 14,
          zIndex: 10,
          display: { xs: "none", sm: "flex" },
          alignItems: "center",
          gap: 1.75,
          px: 2,
          py: 0.85,
          borderRadius: md3.shape.full,
          bgcolor: alpha(md3.surfaceContainerLowest, 0.92),
          backdropFilter: "blur(8px)",
          boxShadow: md3.elevation.level1,
        }}
      >
        {legendItems.map((item) => (
          <Box key={item.label} sx={{ display: "flex", alignItems: "center", gap: 0.65 }}>
            <Box
              sx={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                bgcolor: item.color,
              }}
            />
            <Typography variant="caption" color="text.secondary" fontWeight={500}>
              {item.label}
            </Typography>
          </Box>
        ))}
      </Box>

      {/* Floating MD3 Segmented Layout Toggle (Top-Right) */}
      <Box
        sx={{
          position: "absolute",
          top: 14,
          right: 14,
          zIndex: 10,
          bgcolor: alpha(md3.surfaceContainerLowest, 0.94),
          backdropFilter: "blur(8px)",
          borderRadius: md3.shape.full,
          boxShadow: md3.elevation.level1,
        }}
      >
        <ToggleButtonGroup
          size="small"
          exclusive
          value={direction}
          onChange={(_e, val) => {
            if (val) setDirection(val);
          }}
        >
          <ToggleButton value="LR" sx={{ px: 1.5, py: 0.5, gap: 0.5 }}>
            <SwapHorizIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption" fontWeight={600}>
              横向
            </Typography>
          </ToggleButton>
          <ToggleButton value="TB" sx={{ px: 1.5, py: 0.5, gap: 0.5 }}>
            <SwapVertIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption" fontWeight={600}>
              纵向
            </Typography>
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <ReactFlow
        key={direction}
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodeClick={(_e, node) => onSelectNode(node.id)}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        nodesConnectable={false}
        elementsSelectable
      >
        <Background color={md3.outlineVariant} gap={22} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </Box>
  );
}
