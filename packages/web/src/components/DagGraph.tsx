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
import { Box, Chip, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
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

const NODE_WIDTH = 244;
const NODE_HEIGHT = 104;

function DagNodeCard({ data }: NodeProps<Node<DagCardData>>) {
  const { md3 } = useTheme();
  const { node, threshold, selected, direction } = data;

  const passedKps = node.knowledge_points.filter((kp) =>
    meetsMasteryThreshold(kp.mastery_level, threshold),
  ).length;
  const totalKps = node.knowledge_points.length;

  const statusStyles = {
    locked: {
      bg: md3.surfaceContainer,
      border: md3.outlineVariant,
      fg: md3.onSurfaceVariant,
      icon: <LockOutlinedIcon sx={{ fontSize: 18, color: md3.outline }} />,
    },
    available: {
      bg: md3.surfaceContainerLowest,
      border: md3.primary,
      fg: md3.onSurface,
      icon: <RadioButtonUncheckedIcon sx={{ fontSize: 18, color: md3.primary }} />,
    },
    in_progress: {
      bg: md3.primaryContainer,
      border: md3.primary,
      fg: md3.onPrimaryContainer,
      icon: <PlayCircleOutlineIcon sx={{ fontSize: 18, color: md3.onPrimaryContainer }} />,
    },
    completed: {
      bg: md3.successContainer,
      border: md3.success,
      fg: md3.onSuccessContainer,
      icon: <CheckCircleOutlineIcon sx={{ fontSize: 18, color: md3.onSuccessContainer }} />,
    },
  }[node.status];

  const isHorizontal = direction === "LR";

  return (
    <Box
      sx={{
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,
        p: 1.5,
        borderRadius: 3,
        bgcolor: statusStyles.bg,
        color: statusStyles.fg,
        border: `${selected ? 2.5 : 1.5}px solid ${selected ? md3.primary : statusStyles.border}`,
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <Handle
        type="target"
        position={isHorizontal ? Position.Left : Position.Top}
        style={{ background: md3.outline, width: 7, height: 7, border: "none" }}
      />

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <Box sx={{ mt: 0.2 }}>{statusStyles.icon}</Box>
        <Typography
          variant="subtitle2"
          sx={{
            fontWeight: 600,
            lineHeight: 1.3,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {node.title}
        </Typography>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mt: 1 }}>
        <Chip
          size="small"
          label={`知识点 ${passedKps}/${totalKps}`}
          sx={{
            height: 22,
            fontSize: "0.72rem",
            bgcolor: md3.surfaceContainerLowest,
            color: md3.onSurface,
            border: `1px solid ${md3.outlineVariant}`,
          }}
        />
        <Typography variant="caption" sx={{ opacity: 0.85 }}>
          约 {node.estimated_minutes} min
        </Typography>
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
      nodesep: 42,
      ranksep: 72,
      marginx: 24,
      marginy: 24,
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
          width: 16,
          height: 16,
        },
      };
    });

    return { flowNodes: fNodes, flowEdges: fEdges };
  }, [nodes, edges, threshold, selectedNodeId, direction, md3]);

  return (
    <Box
      sx={{
        position: "relative",
        height: 540,
        borderRadius: 4,
        overflow: "hidden",
        bgcolor: md3.surfaceContainerLow,
        border: `1px solid ${md3.outlineVariant}`,
        "& .react-flow__controls": {
          boxShadow: "none",
          borderRadius: 2.5,
          overflow: "hidden",
          border: `1px solid ${md3.outlineVariant}`,
        },
        "& .react-flow__controls-button": {
          backgroundColor: md3.surfaceContainerLowest,
          color: md3.onSurface,
          borderBottom: `1px solid ${md3.outlineVariant}`,
          fill: md3.onSurface,
          "&:hover": {
            backgroundColor: md3.surfaceContainerHigh,
          },
          "& svg": {
            fill: md3.onSurface,
          },
        },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 10,
          bgcolor: md3.surfaceContainerLowest,
          borderRadius: 999,
          border: `1px solid ${md3.outlineVariant}`,
          p: 0.25,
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
          <ToggleButton value="LR" sx={{ border: "none", borderRadius: 999, px: 1.5 }}>
            <SwapHorizIcon fontSize="small" sx={{ mr: 0.5 }} />
            <Typography variant="caption">横向</Typography>
          </ToggleButton>
          <ToggleButton value="TB" sx={{ border: "none", borderRadius: 999, px: 1.5 }}>
            <SwapVertIcon fontSize="small" sx={{ mr: 0.5 }} />
            <Typography variant="caption">纵向</Typography>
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
        fitViewOptions={{ padding: 0.18 }}
        proOptions={{ hideAttribution: true }}
        nodesConnectable={false}
        elementsSelectable
      >
        <Background color={md3.outlineVariant} gap={20} size={1} />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => {
            const d = n.data as DagCardData;
            if (d?.node?.status === "completed") return md3.success;
            if (d?.node?.status === "in_progress") return md3.primary;
            if (d?.node?.status === "available") return md3.secondary;
            return md3.outlineVariant;
          }}
          style={{
            backgroundColor: md3.surfaceContainerLowest,
            border: `1px solid ${md3.outlineVariant}`,
            borderRadius: 10,
          }}
        />
      </ReactFlow>
    </Box>
  );
}
