import { DomainError } from '../common/errors';
import { AddressRepository, AddressView } from '../infra/postgres/address.repository';
import { UserRepository, UserRecord } from '../infra/postgres/user.repository';
import { EventPublisher } from './event-publisher';

export type UserProfileView = { userId: string; name: string; dob?: string; gender?: string };
export type UserProfileInput = { name: string; dob?: string; gender?: string };
export type UserProfileUpdateInput = { name?: string; dob?: string; gender?: string };
export type AddressCreateInput = {
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  pincode: string;
  lat?: number;
  lng?: number;
  isDefault?: boolean;
};

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly addresses: AddressRepository,
    private readonly events: EventPublisher
  ) {}

  async createProfile(identityId: string, input: UserProfileInput): Promise<{ userId: string }> {
    this.ensureProfileInput(input);
    const existing = await this.users.findByIdentityId(identityId);
    if (existing) {
      throw DomainError.conflict('User already exists');
    }
    const created = await this.users.createUser(identityId, {
      name: input.name,
      dob: input.dob ? new Date(input.dob) : null,
      gender: input.gender ?? null
    });
    await this.events.publish({ name: 'UserProfileCreated', payload: { userId: created.id, identityId } });
    return { userId: created.id };
  }

  async getProfile(identityId: string): Promise<UserProfileView> {
    const user = await this.requireUser(identityId);
    return this.toProfile(user);
  }

  async updateProfile(identityId: string, input: UserProfileUpdateInput): Promise<UserProfileView> {
    const user = await this.requireUser(identityId);
    const updated = await this.users.updateUser(user.id, {
      name: input.name ?? undefined,
      dob: input.dob ? new Date(input.dob) : undefined,
      gender: input.gender ?? undefined
    });
    return this.toProfile(updated);
  }

  async listAddresses(identityId: string): Promise<AddressView[]> {
    const user = await this.requireUser(identityId);
    return this.addresses.listByUser(user.id);
  }

  async addAddress(identityId: string, input: AddressCreateInput): Promise<AddressView> {
    const user = await this.requireUser(identityId);
    this.ensureAddressInput(input);
    return this.addresses.createAddress(user.id, input);
  }

  private async requireUser(identityId: string): Promise<UserRecord> {
    const user = await this.users.findByIdentityId(identityId);
    if (!user) {
      throw DomainError.notFound('User not found');
    }
    return user;
  }

  private toProfile(user: UserRecord): UserProfileView {
    return {
      userId: user.id,
      name: user.name,
      dob: user.dob ? user.dob.toISOString().slice(0, 10) : undefined,
      gender: user.gender ?? undefined
    };
  }

  private ensureProfileInput(input: UserProfileInput): void {
    if (!input.name?.trim()) {
      throw DomainError.badRequest('INVALID_REQUEST', 'Name is required');
    }
  }

  private ensureAddressInput(input: AddressCreateInput): void {
    if (!input.line1?.trim()) {
      throw DomainError.badRequest('INVALID_ADDRESS', 'line1 is required');
    }
    if (!input.city?.trim()) {
      throw DomainError.badRequest('INVALID_ADDRESS', 'city is required');
    }
    if (!input.pincode?.trim()) {
      throw DomainError.badRequest('INVALID_ADDRESS', 'pincode is required');
    }
  }
}
