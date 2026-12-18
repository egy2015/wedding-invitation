export type PackageTier = "basic" | "full" | null;

export function canEditMomentLink(tier: PackageTier, previousLink: string) {
  return tier === "full" || (tier === null && previousLink !== "");
}

export function momentLinkForSave(tier: PackageTier, previousLink: string, submittedLink: unknown) {
  if (canEditMomentLink(tier, previousLink)) return submittedLink;
  return submittedLink === undefined || submittedLink === "" || submittedLink === previousLink ? previousLink : null;
}
