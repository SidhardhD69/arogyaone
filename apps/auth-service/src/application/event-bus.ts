export type DomainEvent = { name: string; payload: Record<string, unknown> };

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  getPublished?(): DomainEvent[]; // useful for tests
}

export class InMemoryEventBus implements EventBus {
  private readonly events: DomainEvent[] = [];

  async publish(event: DomainEvent): Promise<void> {
    this.events.push(event);
    console.info('[event]', event.name, JSON.stringify(event.payload));
  }

  getPublished(): DomainEvent[] {
    return [...this.events];
  }
}
