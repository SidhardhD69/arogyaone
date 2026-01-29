import { HttpException, HttpStatus, Inject } from '@nestjs/common';

import { CartRepository, CartItemUpsert } from '../infra/postgres/cart.repository';
import { OrderListItem, OrderRepository, OrderStatus, PaymentStatus } from '../infra/postgres/order.repository';
import { EventPublisher } from './event-publisher';

export type CartUpsertRequest = {
  items: Array<{
    productId?: string;
    quantity?: number;
    priceSnapshot?: number;
    currency?: string;
    requiresPrescription?: boolean;
    catalogRef?: string;
    productName?: string;
    brand?: string;
    productType?: string;
  }>;
};

export type CheckoutRequest = {
  paymentMethod?: string;
  addressId?: string;
  paymentIntentId?: string;
};

export class OrderService {
  constructor(
    private readonly carts: CartRepository,
    private readonly orders: OrderRepository,
    @Inject('EVENT_PUBLISHER') private readonly events: EventPublisher
  ) {}

  async confirmOrder(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (order.status !== 'PLACED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order cannot be confirmed from current state' }, HttpStatus.BAD_REQUEST);
    }

    const updated = await this.orders.transitionStatus(orderId, ['PLACED'], 'CONFIRMED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async markPaymentCaptured(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    const allowed: PaymentStatus[] = ['PENDING', 'REQUIRES_ACTION'];
    if (!allowed.includes(order.payment_status)) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Payment already resolved' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionPaymentStatus(orderId, allowed, 'CAPTURED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Payment transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async markPaymentFailed(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    const allowed: PaymentStatus[] = ['PENDING', 'REQUIRES_ACTION'];
    if (!allowed.includes(order.payment_status)) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Payment already resolved' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionPaymentStatus(orderId, allowed, 'FAILED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Payment transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async packOrder(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (order.status !== 'CONFIRMED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order must be confirmed before packing' }, HttpStatus.BAD_REQUEST);
    }
    if (order.payment_status !== 'CAPTURED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Payment must be captured before packing' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionStatus(orderId, ['CONFIRMED'], 'PACKED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async shipOrder(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (order.status !== 'PACKED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order must be packed before shipping' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionStatus(orderId, ['PACKED'], 'SHIPPED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async deliverOrder(orderId: string) {
    const order = await this.orders.getOrderRecord(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (order.status !== 'SHIPPED') {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order must be shipped before delivery' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionStatus(orderId, ['SHIPPED'], 'DELIVERED');
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }
    return this.orders.getOrderById(orderId);
  }

  async cancelOrder(userId: string, orderId: string, reason?: string) {
    const data = await this.orders.getOrderWithItems(orderId);
    if (!data || data.order.user_id !== userId) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(data.order.status)) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order cannot be cancelled' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionStatus(orderId, ['PLACED', 'CONFIRMED', 'PACKED'], 'CANCELLED', {
      cancellationReason: reason ?? null
    });
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }

    await this.events.publish({
      name: 'OrderCancelled',
      payload: {
        orderId,
        userId,
        reason: reason ?? undefined
      }
    });

    return { orderId };
  }

  async adminCancelOrder(orderId: string, reason?: string) {
    const data = await this.orders.getOrderWithItems(orderId);
    if (!data) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(data.order.status)) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order cannot be cancelled' }, HttpStatus.BAD_REQUEST);
    }
    const updated = await this.orders.transitionStatus(orderId, ['PLACED', 'CONFIRMED', 'PACKED'], 'CANCELLED', {
      cancellationReason: reason ?? null
    });
    if (!updated) {
      throw new HttpException({ code: 'INVALID_STATE', message: 'Order transition rejected' }, HttpStatus.BAD_REQUEST);
    }

    await this.events.publish({
      name: 'OrderCancelled',
      payload: {
        orderId,
        userId: data.order.user_id,
        reason: reason ?? undefined
      }
    });

    return { orderId };
  }

  async adminListOrders(filters: { status?: string; paymentStatus?: string; from?: string; to?: string; limit?: number; offset?: number }): Promise<OrderListItem[]> {
    const status = filters.status as OrderStatus | undefined;
    const paymentStatus = filters.paymentStatus as PaymentStatus | undefined;
    return this.orders.listOrders({
      status,
      paymentStatus,
      from: filters.from,
      to: filters.to,
      limit: filters.limit,
      offset: filters.offset
    });
  }

  async adminGetOrder(orderId: string) {
    const order = await this.orders.getOrderById(orderId);
    if (!order) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    return order;
  }

  async getCart(userId: string) {
    const cart = await this.carts.getActiveCart(userId);
    return cart ?? { cartId: null, userId, status: 'ACTIVE', items: [] };
  }

  async upsertCart(userId: string, request: CartUpsertRequest) {
    const items = request.items ?? [];
    const normalized: CartItemUpsert[] = items.map((item) => this.normalizeCartItem(item));
    return this.carts.upsertCart(userId, normalized);
  }

  async checkout(userId: string, request: CheckoutRequest) {
    if (!request.paymentMethod?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'paymentMethod is required' }, HttpStatus.BAD_REQUEST);
    }
    if (!request.addressId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'addressId is required' }, HttpStatus.BAD_REQUEST);
    }

    const cart = await this.carts.getActiveCart(userId);
    if (!cart || cart.items.length === 0) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'Cart is empty' }, HttpStatus.BAD_REQUEST);
    }

    // Pull full snapshots from cart_items including metadata needed for order_items
    const cartSnapshots = await this.carts.getCartItemSnapshots(cart.cartId);
    for (const item of cartSnapshots) {
      if (!item.product_name?.trim() || !item.product_type?.trim()) {
        throw new HttpException({ code: 'INVALID_REQUEST', message: 'cart items require productName and productType' }, HttpStatus.BAD_REQUEST);
      }
    }

    const { orderId } = await this.orders.createOrderFromCart(userId, cart.cartId, cartSnapshots, {
      paymentMethod: request.paymentMethod,
      addressId: request.addressId,
      paymentIntentId: request.paymentIntentId
    });

    await this.events.publish({
      name: 'OrderPlaced',
      payload: {
        orderId,
        userId,
        totalAmount: cart.items.reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0),
        currency: cart.items[0]?.currency ?? 'INR',
        paymentIntentId: request.paymentIntentId,
        addressId: request.addressId,
        items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity, unitPrice: item.priceSnapshot }))
      }
    });

    return { orderId, paymentIntentId: request.paymentIntentId ?? null };
  }

  async getOrder(userId: string, orderId: string) {
    if (!orderId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'orderId is required' }, HttpStatus.BAD_REQUEST);
    }
    const order = await this.orders.getOrderById(orderId);
    if (!order || order.userId !== userId) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Order not found' }, HttpStatus.NOT_FOUND);
    }
    return order;
  }

  private normalizeCartItem(item: CartUpsertRequest['items'][number]): CartItemUpsert {
    const productId = item.productId?.trim();
    if (!productId) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'productId is required' }, HttpStatus.BAD_REQUEST);
    }
    const quantity = item.quantity;
    if (quantity === undefined || !Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'quantity must be > 0' }, HttpStatus.BAD_REQUEST);
    }
    const price = item.priceSnapshot;
    if (price === undefined || price === null || Number(price) < 0) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'priceSnapshot must be >= 0' }, HttpStatus.BAD_REQUEST);
    }
    const currency = item.currency?.trim();
    if (!currency) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'currency is required' }, HttpStatus.BAD_REQUEST);
    }
    return {
      productId,
      quantity,
      priceSnapshot: Number(price),
      currency,
      requiresPrescription: item.requiresPrescription === true,
      catalogRef: item.catalogRef?.trim() || undefined,
      productName: item.productName?.trim() || undefined,
      brand: item.brand?.trim() || undefined,
      productType: item.productType?.trim() || undefined
    };
  }
}
