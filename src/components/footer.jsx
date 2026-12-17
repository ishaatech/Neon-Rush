
export default function Footer() {
  return (
    <footer
      style={{
        background: "#030711",
        borderTop: "1px solid rgba(0,234,255,0.2)",
        padding: "28px 20px",
        textAlign: "center",
        color: "#8994a8",
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          color: "#00eaff",
          fontSize: "13px",
          fontWeight: 800,
          letterSpacing: "5px",
          marginBottom: "12px",
        }}
      >
        NEON RUSH
      </div>

      <p style={{ margin: "0 0 8px", fontSize: "13px", letterSpacing: "2px" }}>
        OWNED & CREATED BY
      </p>

      <h3
        style={{
          margin: "0 0 12px",
          color: "#ffffff",
          fontSize: "20px",
          letterSpacing: "3px",
          textTransform: "uppercase",
        }}
      >
        Ishika Rastogi
      </h3>

      <p style={{ margin: 0, fontSize: "11px", letterSpacing: "3px" }}>
        © 2026 · ALL RIGHTS RESERVED
      </p>
    </footer>
  );
}
