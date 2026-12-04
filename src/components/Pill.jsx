import { FONT } from "../utils/constants";

export default function Pill({ children, bg, color, style: s }) {
  return (
    <span
      style={{
        fontSize: 10,
        fontWeight: 500,
        color,
        background: bg,
        padding: "2px 8px",
        borderRadius: 4,
        fontFamily: FONT,
        whiteSpace: "nowrap",
        ...s,
      }}
    >
      {children}
    </span>
  );
}
