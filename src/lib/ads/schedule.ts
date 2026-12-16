export type DurationPreset = "ONE_WEEK" | "TWO_WEEKS" | "FOUR_WEEKS" | "CUSTOM";

const PRESET_DAYS: Record<Exclude<DurationPreset, "CUSTOM">, number> = {
  ONE_WEEK: 7,
  TWO_WEEKS: 14,
  FOUR_WEEKS: 28,
};

export function resolveCampaignSchedule(params: {
  durationPreset: DurationPreset;
  startAt?: Date | string | null;
  endAt?: Date | string | null;
}): { startAt: Date; endAt: Date } {
  const now = new Date();
  const startAt = params.startAt ? new Date(params.startAt) : now;

  if (params.durationPreset === "CUSTOM") {
    if (!params.endAt) {
      throw new Error("Custom duration requires an end date");
    }
    const endAt = new Date(params.endAt);
    if (endAt <= startAt) {
      throw new Error("End date must be after start date");
    }
    return { startAt, endAt };
  }

  const days = PRESET_DAYS[params.durationPreset];
  const endAt = new Date(startAt.getTime() + days * 24 * 60 * 60 * 1000);
  return { startAt, endAt };
}
