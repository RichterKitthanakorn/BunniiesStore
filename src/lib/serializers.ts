import {
  parseProductImages,
  type CreditRecord,
  type ProductRecord,
} from "./db";
import { getImageUrl } from "./storage";
import type { CreditItem } from "@/types/credit";
import type { ProductItem } from "@/types/product";

export function serializeCredit(record: CreditRecord): CreditItem {
  return {
    ...record,
    is_pinned: Boolean(record.is_pinned),
    image_url: getImageUrl(record.image_filename),
  };
}

export function serializeProduct(record: ProductRecord): ProductItem {
  const images = parseProductImages(record.images_json);
  return {
    id: record.id,
    name: record.name,
    price: Number(record.price),
    description: record.description,
    images,
    image_urls: images.map(getImageUrl),
    status: record.status,
    contact_info: record.contact_info,
    is_pinned: Boolean(record.is_pinned),
    created_at: record.created_at,
    updated_at: record.updated_at,
  };
}
