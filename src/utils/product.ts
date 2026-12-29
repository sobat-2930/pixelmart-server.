// Inclusion-only projections: any field not listed here (for example the private
// "fileKey") is never returned by public endpoints.
export const PRODUCT_CARD_PROJECTION = {
  name: 1,
  category: 1,
  price: 1,
  discountPrice: 1,
  thumbnail: 1,
  sellerName: 1,
  rating: 1,
  totalSales: 1,
  fileType: 1,
};

export const PRODUCT_DETAIL_PROJECTION = {
  ...PRODUCT_CARD_PROJECTION,
  sellerId: 1,
  shortDescription: 1,
  description: 1,
  previewImages: 1,
  fileSize: 1,
  tags: 1,
  reviewCount: 1,
  createdAt: 1,
  updatedAt: 1,
};

export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Stored on every product so price filtering and sorting can use one indexed field.
export const computeFinalPrice = (price: number, discountPrice?: number | null): number =>
  discountPrice && discountPrice > 0 && discountPrice < price ? discountPrice : price;