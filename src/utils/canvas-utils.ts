import type {
  PlacedImage,
  PlacedNote,
  PlacedShape,
  PlacedText,
  PlacedVideo,
} from "@/types/canvas";
import type { CanvasElement } from "@/lib/storage";

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

// Helper to convert PlacedImage to storage format
export const imageToCanvasElement = (image: PlacedImage): CanvasElement => ({
  id: image.id,
  type: "image",
  imageId: image.id, // We'll use the same ID for both
  hidden: image.hidden,
  locked: image.locked,
  generation: image.generation,
  posterSheet: image.posterSheet,
  opacity: image.opacity,
  ...(image.promptHint && { promptHint: image.promptHint }),
  transform: {
    x: image.x,
    y: image.y,
    scale: 1, // We store width/height separately, so scale is 1
    rotation: image.rotation,
    ...(image.cropX !== undefined && {
      cropBox: {
        x: image.cropX,
        y: image.cropY || 0,
        width: image.cropWidth || 1,
        height: image.cropHeight || 1,
      },
    }),
  },
  zIndex: image.z || 0,
  width: image.width,
  height: image.height,
});

// 텍스트 → 저장 형식
export const textToCanvasElement = (t: PlacedText): CanvasElement => ({
  id: t.id,
  type: "text",
  posterSheet: t.posterSheet,
  hidden: t.hidden,
  locked: t.locked,
  transform: { x: t.x, y: t.y, scale: 1, rotation: t.rotation },
  zIndex: t.z || 0,
  text: t.text,
  fontSize: t.fontSize,
  fill: t.fill,
  fontFamily: t.fontFamily,
  letterSpacing: t.letterSpacing,
  lineHeight: t.lineHeight,
  strokeWidth: t.strokeWidth,
  shadowColor: t.shadowColor,
  shadowBlur: t.shadowBlur,
  shadowOffset: t.shadowOffset,
  bold: t.bold,
  fontWeight: t.fontWeight,
  align: t.align,
  stroke: t.stroke,
});

// 도형 → 저장 형식
export const shapeToCanvasElement = (sp: PlacedShape): CanvasElement => ({
  id: sp.id,
  type: "shape",
  hidden: sp.hidden,
  locked: sp.locked,
  transform: { x: sp.x, y: sp.y, scale: 1, rotation: sp.rotation },
  zIndex: sp.z || 0,
  width: sp.width,
  height: sp.height,
  kind: sp.kind,
  fill: sp.fill,
  stroke: sp.stroke,
  strokeWidth: sp.strokeWidth,
  opacity: sp.opacity,
});

// 메모 → 저장 형식
export const noteToCanvasElement = (n: PlacedNote): CanvasElement => ({
  id: n.id,
  type: "note",
  transform: { x: n.x, y: n.y, scale: 1, rotation: 0 },
  zIndex: 0,
  width: n.width,
  text: n.text,
  color: n.color,
  done: n.done,
  targetX: n.targetX,
  targetY: n.targetY,
});

// Helper to convert PlacedVideo to storage format
export const videoToCanvasElement = (video: PlacedVideo): CanvasElement => ({
  id: video.id,
  type: "video",
  videoId: video.id, // We'll use the same ID for both
  hidden: video.hidden,
  locked: video.locked,
  generation: video.generation,
  transform: {
    x: video.x,
    y: video.y,
    scale: 1, // We store width/height separately, so scale is 1
    rotation: video.rotation,
    ...(video.cropX !== undefined && {
      cropBox: {
        x: video.cropX,
        y: video.cropY || 0,
        width: video.cropWidth || 1,
        height: video.cropHeight || 1,
      },
    }),
  },
  zIndex: video.z || 0,
  width: video.width,
  height: video.height,
  duration: video.duration,
  currentTime: video.currentTime,
  isPlaying: video.isPlaying,
  volume: video.volume,
  muted: video.muted,
});

// Convert canvas coordinates to screen coordinates
export const canvasToScreen = (
  canvasX: number,
  canvasY: number,
  viewport: Viewport,
): { x: number; y: number } => {
  return {
    x: canvasX * viewport.scale + viewport.x,
    y: canvasY * viewport.scale + viewport.y,
  };
};

// Calculate bounding box for an image considering rotation
export const calculateBoundingBox = (
  image: PlacedImage,
): { x: number; y: number; width: number; height: number } => {
  const { x, y, width, height, rotation } = image;

  // If no rotation, return simple bounding box
  if (!rotation || rotation === 0) {
    return {
      x,
      y,
      width,
      height,
    };
  }

  // Convert rotation from degrees to radians
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Calculate the four corners of the original rectangle
  const corners = [
    { x: 0, y: 0 }, // top-left
    { x: width, y: 0 }, // top-right
    { x: width, y: height }, // bottom-right
    { x: 0, y: height }, // bottom-left
  ];

  // Rotate each corner around the top-left corner (0,0)
  const rotatedCorners = corners.map((corner) => ({
    x: corner.x * cos - corner.y * sin,
    y: corner.x * sin + corner.y * cos,
  }));

  // Find the bounding box of the rotated corners
  const xs = rotatedCorners.map((c) => c.x);
  const ys = rotatedCorners.map((c) => c.y);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    x: x + minX,
    y: y + minY,
    width: maxX - minX,
    height: maxY - minY,
  };
};
