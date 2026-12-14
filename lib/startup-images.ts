// The opening screen of the installed app on iPhones and iPads (Android makes
// its own from the manifest's icon and background colour). iOS needs one image
// per screen size, matched by media query, or it shows a blank white screen.
// Images: public/splash/<width>x<height>.png (pixels), the DH. mark on the brand blue.

const SCREENS: [number, number, number][] = [
  [440, 956, 3],
  [402, 874, 3],
  [430, 932, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [414, 896, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 736, 3],
  [375, 667, 2],
  [320, 568, 2],
  [1032, 1376, 2],
  [1024, 1366, 2],
  [834, 1210, 2],
  [834, 1194, 2],
  [820, 1180, 2],
  [834, 1112, 2],
  [810, 1080, 2],
  [768, 1024, 2],
  [744, 1133, 2],
];

export const startupImages = SCREENS.map(([w, h, dpr]) => ({
  url: `/splash/${w * dpr}x${h * dpr}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
}));
