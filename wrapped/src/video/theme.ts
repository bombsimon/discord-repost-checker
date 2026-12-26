export const COLORS = {
  ink: "#141511",
  paper: "#F5F2E8",
  mint: "#C4F6A6",
  coral: "#FF7657",
  sky: "#9CCBFF",
  sun: "#FFD04A",
} as const;

export const VIDEO = { width: 720, height: 1280, fps: 30 } as const;

export const MARGIN = 56;
export const CONTENT_WIDTH = VIDEO.width - 2 * MARGIN;
