export type DeliveryDomainEvent = { name: string; payload: Record<string, unknown> };

export interface EventPublisher {
  publish(event: DeliveryDomainEvent): Promise<void>;
}

export class NoopEventPublisher implements EventPublisher {
  async publish(): Promise<void> {
    // intentionally no-op
  }
}
