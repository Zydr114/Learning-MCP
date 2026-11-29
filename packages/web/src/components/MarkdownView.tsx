import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

export function MarkdownView({ content }: { content: string }) {
  const theme = useTheme();
  const { md3 } = theme;
  const isDark = theme.palette.mode === "dark";

  return (
    <Box
      sx={{
        lineHeight: 1.72,
        fontSize: "0.94rem",
        color: md3.onSurface,
        wordBreak: "break-word",
        "& p": { mt: 0, mb: 1.25 },
        "& p:last-child": { mb: 0 },
        "& h1, & h2, & h3, & h4": {
          mt: 1.75,
          mb: 0.75,
          fontWeight: 600,
          lineHeight: 1.35,
        },
        "& ul, & ol": { pl: 2.75, my: 0.75 },
        "& li": { mb: 0.35 },
        "& blockquote": {
          m: 0,
          my: 1.25,
          pl: 2,
          pr: 1.5,
          py: 0.75,
          borderLeft: `3px solid ${md3.primary}`,
          bgcolor: md3.surfaceContainer,
          color: md3.onSurfaceVariant,
          borderRadius: `0 ${md3.shape.small} ${md3.shape.small} 0`,
        },
        "& code": {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: "0.85em",
          px: 0.65,
          py: 0.15,
          borderRadius: "6px",
          bgcolor: md3.surfaceContainerHigh,
          color: md3.onSurface,
        },
        "& pre": {
          p: 1.75,
          my: 1.25,
          borderRadius: md3.shape.medium,
          overflowX: "auto",
          bgcolor: md3.surfaceContainer,
          "& code": {
            p: 0,
            bgcolor: "transparent",
            fontSize: "0.84rem",
            lineHeight: 1.6,
          },
        },
        "& table": {
          borderCollapse: "collapse",
          width: "100%",
          my: 1.25,
          fontSize: "0.875rem",
          borderRadius: md3.shape.small,
          overflow: "hidden",
        },
        "& th, & td": {
          border: `1px solid ${md3.outlineVariant}`,
          px: 1.5,
          py: 0.85,
          textAlign: "left",
        },
        "& th": {
          bgcolor: md3.surfaceContainer,
          fontWeight: 600,
        },
        "& .katex-display": {
          overflowX: "auto",
          overflowY: "hidden",
          py: 0.5,
        },
        // MD3-harmonized syntax highlighting tokens for rehype-highlight
        "& .hljs-comment, & .hljs-quote": {
          color: md3.outline,
          fontStyle: "italic",
        },
        "& .hljs-keyword, & .hljs-selector-tag, & .hljs-built_in": {
          color: isDark ? "#D7BDE4" : "#6B5677",
          fontWeight: 500,
        },
        "& .hljs-string, & .hljs-attr, & .hljs-template-tag": {
          color: isDark ? "#92D5AB" : "#2B6A46",
        },
        "& .hljs-number, & .hljs-literal, & .hljs-symbol": {
          color: isDark ? "#F0BE78" : "#855712",
        },
        "& .hljs-title, & .hljs-section, & .hljs-function": {
          color: md3.primary,
          fontWeight: 500,
        },
        "& .hljs-type, & .hljs-class": {
          color: isDark ? "#F2B8B5" : "#9E3A33",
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
