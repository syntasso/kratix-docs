// The shape of roadmap.json, as set by the public roadmap data contract.
// Optional fields are left out when they are empty or don't apply to the
// item's column. Later items have only id, title and column.

export type Column = "now" | "next" | "later" | "shipped";

export type Product = "Kratix" | "SKE" | "SKA";

export interface RoadmapItem {
  id: string;
  title: string;
  column: Column;
  products?: Product[];
  releaseLevel?: string;
  // YYYY-MM-DD. Now items only.
  started?: string;
  // YYYY-MM-DD. Shipped items only, and always present for them.
  completed?: string;
  // "<component> v<version>", several separated by commas. Shipped items only.
  releasedIn?: string;
  userStory?: string;
  summary?: string;
  // Shipped items only.
  announcement?: string;
  docs?: string;
}

export interface Roadmap {
  // ISO time of the sync run.
  syncedAt: string;
  items: RoadmapItem[];
}
