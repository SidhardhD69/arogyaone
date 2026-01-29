export type ProductSummary = {
  productId: string;
  type: string;
  name: string;
  brandId?: string;
  price: number;
  currency: string;
  requiresPrescription: boolean;
};

export type ProductDetail = ProductSummary & {
  description?: string;
  attributes?: Record<string, unknown>;
};

export type Pagination = { page: number; pageSize: number; total: number };

export type Category = { categoryId: string; name: string; parentId?: string };

export type CartItem = {
  id: string;
  productId: string;
  quantity: number;
  priceSnapshot: number;
  currency: string;
  requiresPrescription: boolean;
  catalogRef?: string;
  productName?: string;
  brand?: string;
  productType?: string;
};

export type CartView = {
  cartId: string | null;
  version: string;
  totals: { subtotal: number; currency: string };
  items: CartItem[];
  correlationId: string;
};

export type OrderView = {
  orderId: string;
  userId: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  paymentIntentId?: string;
  paymentMethod?: string;
  addressId?: string;
  items: Array<{
    productId: string;
    catalogRef?: string;
    productName?: string;
    brand?: string;
    productType?: string;
    quantity: number;
    unitPrice: number;
    currency: string;
    requiresPrescription: boolean;
  }>;
  correlationId?: string;
};
