export type HindiPreview = { name: string; bytes: number; sha256: string; assetId: number };

// An explicitly enabled local iOS build resolves this module to generated preview assets.
export const hindiBookPreview: Readonly<Record<string, HindiPreview | undefined>> = {};
