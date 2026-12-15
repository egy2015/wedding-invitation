import type { ComponentType } from "react";
import { ClassicTemplate } from "./classic/ClassicTemplate";
import { themes, type ThemeId } from "./themes";
import type { TemplateProps } from "./types";

// Templates live in code; invitations store templateId + templateVersion. All seven share the
// Classic layout and differ by theme (src/templates/themes.ts). The CMS can rename, recolor, or
// deactivate them, but cannot add ids that do not exist here.
type Entry = { name: string; version: number; Component: ComponentType<TemplateProps> };
export const templates = Object.fromEntries(
  Object.values(themes).map((theme) => [theme.id, { name: theme.name, version: 1, Component: ClassicTemplate }]),
) as Record<ThemeId, Entry>;

export type TemplateId = ThemeId;

export function getTemplate(templateId: string) {
  return Object.hasOwn(templates, templateId) ? templates[templateId as TemplateId] : null;
}
