export const theme = {
  Color: {
    Base: {
      Surface: {
        1: "#141414",
        2: "#1E1E1E",
        3: "#2A2A2A",
      },
      Content: {
        1: "#FFFFFF",
        2: "#A0A0A0",
        3: "#666666",
      }
    },
    Accent: {
      Surface: {
        1: "#FF4400",
        2: "#CC3300",
      },
      Content: {
        1: "#FFFFFF",
      }
    },
    Feedback: {
      Success: "#00CC66",
      Warning: "#FF9900",
      Error: "#FF3333",
      Focus: "#3399FF",
      Signal: "#9933FF",
    }
  },
  Type: {
    Expressive: {
      Display: {
        L: { fontFamily: "'Bebas Neue', sans-serif", fontSize: "64px", lineHeight: "1.1", letterSpacing: "1px" },
        M: { fontFamily: "'Bebas Neue', sans-serif", fontSize: "48px", lineHeight: "1.1", letterSpacing: "1px" },
        S: { fontFamily: "'Bebas Neue', sans-serif", fontSize: "32px", lineHeight: "1.1", letterSpacing: "1px" },
      }
    },
    Readable: {
      Body: {
        L: { fontFamily: "'Inter', sans-serif", fontSize: "16px", lineHeight: "1.5" },
        M: { fontFamily: "'Inter', sans-serif", fontSize: "14px", lineHeight: "1.5" },
        S: { fontFamily: "'Inter', sans-serif", fontSize: "12px", lineHeight: "1.5" },
      },
      Label: {
        S: { fontFamily: "'Inter', sans-serif", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.5px" }
      }
    }
  },
  Space: {
    Base: 4,
    S: 8,
    M: 16,
    L: 24,
    XL: 32,
    XXL: 64,
  },
  Radius: {
    S: "4px",
    M: "8px",
    L: "16px",
    Full: "9999px",
  },
  Effect: {
    Shadow: {
      Drop: {
        1: "0 4px 12px rgba(0,0,0,0.1)",
        2: "0 8px 24px rgba(0,0,0,0.2)",
      }
    }
  },
  Motion: {
    Base: 100,
    Root: 300,
  }
};

export const mergeStyles = (...styles: (React.CSSProperties | undefined)[]) => {
  return Object.assign({}, ...styles.filter(Boolean));
};
