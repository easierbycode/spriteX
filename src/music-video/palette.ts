/** Blue, '96 E36 Dakar Yellow, and white — the whole video lives in this set. */
export const PAL = {
  void: "#020814",
  night: "#041428",
  deep: "#072044",
  blue: "#0B3A7A",
  mid: "#1560B8",
  sky: "#2E86E0",
  ice: "#7EC8FF",
  glow: "#B9E4FF",
  dakar: "#F2C500",
  dakarHi: "#FFD000",
  dakarLo: "#C49A00",
  dakarShade: "#8A6A00",
  white: "#FFFFFF",
  mist: "#E8F4FF",
  smoke: "#C9D8EA",
  black: "#07090E",
  rubber: "#1A1D24",
  chrome: "#D5DEE8",
  glass: "#1A3A62",
  angel: "#FFF6C8",
  tail: "#FF3A2A",
  asphalt: "#0A1424",
  line: "#DDE8F5",
} as const;

export type PalKey = keyof typeof PAL;
