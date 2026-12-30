export type Currency = 'NGN';

export type ProductStatus = 'draft' | 'active' | 'archived';
export type VendorStatus = 'pending' | 'approved' | 'suspended' | 'rejected';
export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'ready_for_dispatch'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'payment_failed';

export interface MarketplaceVendor {
  id: string;
  name: string;
  slug: string;
  vendorType: 'platform' | 'farmer' | 'cooperative' | 'business';
  status: VendorStatus;
  isPlatformManaged: boolean;
}

export interface ProductVariant {
  id: string;
  sku?: string;
  name: string;
  attributes: Record<string, string>;
  priceMinor: number;
  compareAtPriceMinor?: number;
  currency: Currency;
  availableQuantity?: number;
  quantityOnHand?: number;
  quantityReserved?: number;
}

export interface MarketplaceProduct {
  id: string;
  vendorId: string;
  categoryId?: string;
  categoryName?: string;
  name: string;
  slug: string;
  shortDescription: string;
  description?: string;
  status: ProductStatus;
  featured: boolean;
  imageUrl?: string;
  imageAlt?: string;
  variants: ProductVariant[];
}

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  imageUrl?: string;
  unitPriceMinor: number;
  quantity: number;
  availableQuantity?: number;
}

export interface DeliveryAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  deliveryNote?: string;
}

export interface CheckoutRequest {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: DeliveryAddress;
  items: Array<{ variantId: string; quantity: number }>;
  customerNote?: string;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'partially_refunded' | 'refunded';
  currency: Currency;
  subtotalMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
  createdAt: string;
}
