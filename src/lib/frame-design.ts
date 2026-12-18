import { z } from "zod";

const fraction = z.number().finite().min(0).max(1);
const layerBase = { id: z.string().uuid(), x: fraction, y: fraction };
export const frameDesignSchema = z.object({
  version: z.literal(1),
  background: z.string().regex(/^#[0-9a-f]{6}$/i),
  hole: z.object({ x: fraction, y: fraction, width: fraction, height: fraction, shape: z.enum(["rectangle", "oval"]) }),
  layers: z.array(z.discriminatedUnion("type", [
    z.object({ ...layerBase, type: z.literal("text"), text: z.string().max(120), color: z.string().regex(/^#[0-9a-f]{6}$/i), size: z.number().finite().min(16).max(180) }),
    z.object({ ...layerBase, type: z.literal("image"), src: z.string().max(8 * 1024 * 1024).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/), width: fraction, height: fraction, overPhoto: z.boolean().default(false) }),
  ])).max(20),
});
export type FrameDesign = z.infer<typeof frameDesignSchema>;

export const emptyFrame: FrameDesign = {
  version: 1,
  background: "#f4eee8",
  hole: { x: 0.06, y: 0.06, width: 0.88, height: 0.72, shape: "rectangle" },
  layers: [],
};
