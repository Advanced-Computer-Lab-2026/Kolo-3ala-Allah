export const components = ["lecture", "tutorial", "lab"] as const;
export type SlotComponent = (typeof components)[number];
