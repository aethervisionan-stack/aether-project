import { ImageResponse } from "next/og";

export const runtime = "nodejs";

const SIZE = { width: 1200, height: 630 };

/** Dynamic MyNewStore OG — official spaced brand mark. */
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(155deg, #FAFAFA 0%, #F4F4F5 48%, #E4E4E7 100%)",
          color: "#18181B",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(ellipse at 85% 15%, rgba(24,24,27,0.06), transparent 45%), radial-gradient(ellipse at 10% 90%, rgba(16,185,129,0.08), transparent 40%)",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              fontSize: 16,
              letterSpacing: "0.28em",
              color: "#71717A",
              textTransform: "uppercase",
            }}
          >
            SaaS local
          </div>
          <div
            style={{
              fontSize: 36,
              letterSpacing: "0.35em",
              fontWeight: 600,
              textTransform: "uppercase",
            }}
          >
            M Y N E W S T O R E
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 920 }}>
          <div
            style={{
              fontSize: 54,
              lineHeight: 1.08,
              letterSpacing: "-0.045em",
              fontWeight: 650,
            }}
          >
            Site ou loja delivery com IA em minutos
          </div>
          <div
            style={{
              marginTop: 18,
              fontSize: 28,
              lineHeight: 1.3,
              color: "#52525B",
              letterSpacing: "-0.02em",
            }}
          >
            Cardápio, pedidos e Pix — R$ 70/mês · 0% por pedido
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", gap: 10 }}>
            {["Prévia", "Parceiros", "Hunter"].map((label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: 999,
                  border: "1px solid rgba(24,24,27,0.12)",
                  background: "rgba(255,255,255,0.7)",
                  color: "#18181B",
                  fontSize: 16,
                  fontWeight: 500,
                }}
              >
                {label}
              </div>
            ))}
          </div>
          <div
            style={{
              color: "#71717A",
              fontSize: 14,
              letterSpacing: "0.35em",
              fontWeight: 600,
              textTransform: "uppercase",
            }}
          >
            M Y N E W S T O R E
          </div>
        </div>
      </div>
    ),
    SIZE,
  );
}
