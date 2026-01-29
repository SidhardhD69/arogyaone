export type PaymentDomainEvent = { name: string; payload: Record<string, unknown> };

export interface EventPublisher {
  publish(event: PaymentDomainEvent): Promise<void>;
}

export class NoopEventPublisher implements EventPublisher {
  async publish(): Promise<void> {
    // no-op
  }
}
