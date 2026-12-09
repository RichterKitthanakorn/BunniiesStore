import type { CreditCategoryId } from "@/lib/categories";

export interface CreditItem {
  id: string;
  title: string;
  category: CreditCategoryId;
  amount_text: string;
  note: string;
  image_filename: string;
  image_mime: string;
  image_size: number;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  image_url: string;
}

export interface CreditStatsResponse {
  total: number;
  byCategory: Record<CreditCategoryId, number>;
}
