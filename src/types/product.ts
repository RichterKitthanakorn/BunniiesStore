export type ProductStatus = "available" | "sold_out";

export interface ProductItem {
  id: string;
  name: string;
  price: number;
  description: string;
  images: string[];
  image_urls: string[];
  status: ProductStatus;
  contact_info: string;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductStatsResponse {
  total: number;
  available: number;
  soldOut: number;
}
