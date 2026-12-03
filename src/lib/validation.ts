import { z } from "zod";

/** Only known camera commands are accepted; nothing here is forwarded verbatim. */

const speed = z.number().int().min(-100).max(100);

export const loginSchema = z.object({
  password: z.string().min(1).max(200)
});

export const continuousSchema = z
  .object({
    pan: speed.default(0),
    tilt: speed.default(0),
    zoom: speed.default(0)
  })
  .strict()
  .refine((v) => v.pan !== 0 || v.tilt !== 0 || v.zoom !== 0, {
    message: "A move command must change at least one axis."
  });

export const stopSchema = z.object({}).strict();

/**
 * Absolute goto. On this device ISAPI reports tilt as `elevation` (0..900) and
 * pan as `azimuth` (0..3600); zoom is 10..250 (verified in capabilities).
 */
export const absoluteSchema = z
  .object({
    elevation: z.number().int().min(0).max(900),
    azimuth: z.number().int().min(0).max(3600),
    zoom: z.number().int().min(10).max(250)
  })
  .strict();

export const presetIdSchema = z.number().int().min(1).max(300);

export const presetGotoSchema = z.object({ id: presetIdSchema }).strict();

export const presetSaveSchema = z
  .object({
    id: presetIdSchema,
    name: z
      .string()
      .min(1)
      // Device reports maxPresetNameLen = 20 for this firmware.
      .max(20)
      .regex(/^[\p{L}\p{N} ._\-()]+$/u, "Name contains unsupported characters.")
  })
  .strict();

export const presetDeleteSchema = z.object({ id: presetIdSchema }).strict();

export const focusSchema = z
  .object({ command: z.enum(["near", "far", "stop"]) })
  .strict();

export type ContinuousInput = z.infer<typeof continuousSchema>;
export type AbsoluteInput = z.infer<typeof absoluteSchema>;
export type PresetSaveInput = z.infer<typeof presetSaveSchema>;
