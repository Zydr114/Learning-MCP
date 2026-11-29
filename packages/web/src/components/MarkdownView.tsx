import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

export function MarkdownView({ content }: { content: string }) {
  const { md3 } = useTheme();

  return (
    <Box
      sx={{
        lineHeight: 1.7,
        fontSize: "0.95rem",
        color: md3.onSurface,
        wordBreak: "break-word",
        "& p": { mt: 0, mb: 1.25 },
        "& p:last-child": { mb: 0 },
        "& h1, & h2, & h3, & h4": { mt: 1.5, mb: 0.75, fontWeight: 600 },
        "& ul, & ol": { pl: 3, my: 0.75 },
        "& blockquote": {
          m: 0,
          my: 1.25,
          pl: 2,
          py: 0.5,
          borderLeft: `3px solid ${md3.primary}`,
          bgcolor: md3.surfaceContainerLow,
          color: md3.onSurfaceVariant,
          borderRadius: "0 8px 8px 0",
        },
        "& code": {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: "0.86em",
          px: 0.6,
          py: 0.15,
          borderRadius: 1,
          bgcolor: md3.surfaceContainerHigh,
          color: md3.onSurface,
        },
        "& pre": {
          p: 1.5,
          my: 1.25,
          borderRadius: 2.5,
          overflowX: "auto",
          bgcolor: md3.surfaceContainer,
          border: `1px solid ${md3.outlineVariant}`,
          "& code": {
            p: 0,
            bgcolor: "transparent",
            fontSize: "0.85rem",
          },
        },
        "& table": {
          borderCollapse: "collapse",
          width: "100%",
          my: 1.25,
          fontSize: "0.88rem",
        },
        "& th, & td": {
          border: `1px solid ${md3.outlineVariant}`,
          px: 1.25,
          py: 0.75,
          textAlign: "left",
        },
        "& th": {
          bgcolor: md3.surfaceContainerLow,
          fontWeight: 600,
        },
        "& .katex-display": {
          overflowX: "auto",
          overflowY: "hidden",
          py: 0.5,
        },
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
      >
        {content}
      </ReactMarkdown>
    </Box>
  );
}
