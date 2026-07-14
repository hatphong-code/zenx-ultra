const textBase = {
  margin: 0,
  WebkitFontSmoothing: "antialiased",
  textRendering: "geometricPrecision",
};

export function Kicker({
  as: Tag = "span",
  children,
  color = "var(--z-muted)",
  style,
  tone = "default",
}) {
  const toneStyle = tone === "accent"
    ? { color: "var(--z-accent)" }
    : tone === "danger"
      ? { color: "var(--z-red)" }
      : tone === "warning"
        ? { color: "var(--z-amber)" }
        : tone === "bright"
          ? { color: "var(--z-t1)" }
          : { color };

  return (
    <Tag
      style={{
        ...textBase,
        display: Tag === "span" ? "inline-block" : "block",
        fontFamily: "var(--z-font-body)",
        fontSize: "var(--z-text-xs)",
        fontWeight: 800,
        letterSpacing: "var(--z-tracking-caps)",
        lineHeight: "var(--z-leading-normal)",
        textTransform: "uppercase",
        ...toneStyle,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function MetricLabel({ as: Tag = "span", children, color = "var(--z-dim)", style }) {
  return (
    <Tag
      style={{
        ...textBase,
        display: Tag === "span" ? "inline-block" : "block",
        color,
        fontFamily: "var(--z-font-body)",
        fontSize: "var(--z-text-xs)",
        letterSpacing: "var(--z-tracking-wide)",
        lineHeight: "var(--z-leading-normal)",
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function CardTitle({ as: Tag = "h3", children, color = "var(--z-t1)", style }) {
  return (
    <Tag
      style={{
        ...textBase,
        color,
        fontFamily: "var(--z-font-display)",
        fontSize: "var(--z-text-lg)",
        fontWeight: 700,
        lineHeight: "var(--z-leading-tight)",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function HelperText({ as: Tag = "p", children, color = "var(--z-muted)", style }) {
  return (
    <Tag
      style={{
        ...textBase,
        color,
        fontFamily: "var(--z-font-body)",
        fontSize: "var(--z-text-sm)",
        letterSpacing: "var(--z-tracking-normal)",
        lineHeight: "var(--z-leading-relaxed)",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function ActionText({
  as: Tag = "span",
  children,
  color = "inherit",
  style,
  transform = "uppercase",
}) {
  return (
    <Tag
      style={{
        ...textBase,
        display: Tag === "span" ? "inline-block" : "block",
        color,
        fontFamily: "var(--z-font-body)",
        fontSize: "var(--z-text-sm)",
        fontWeight: 800,
        letterSpacing: "var(--z-tracking-caps)",
        lineHeight: "var(--z-leading-normal)",
        textTransform: transform,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function MetricValue({ as: Tag = "span", children, color = "var(--z-t1)", style }) {
  return (
    <Tag
      style={{
        ...textBase,
        display: Tag === "span" ? "inline-block" : "block",
        color,
        fontFamily: "var(--z-font-display)",
        fontSize: "var(--z-text-2xl)",
        fontWeight: 400,
        lineHeight: 1,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
