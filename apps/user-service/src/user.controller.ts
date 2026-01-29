import { Body, Controller, Get, HttpCode, Post, Put, Req } from '@nestjs/common';
import { Request } from 'express';

import { DomainError } from './common/errors';
import { UserService } from './application/user.service';

const identityFromRequest = (req: Request): string => {
  const identityId = req.headers['x-identity-id'] as string | undefined;
  if (!identityId) {
    throw DomainError.unauthorized('Missing identity context');
  }
  return identityId;
};

@Controller('users')
export class UserController {
  constructor(private readonly users: UserService) {}

  @Post()
  @HttpCode(201)
  async create(@Req() req: Request, @Body() body: { name?: string; dob?: string; gender?: string }) {
    const identityId = identityFromRequest(req);
    const result = await this.users.createProfile(identityId, {
      name: body.name ?? '',
      dob: body.dob,
      gender: body.gender
    });
    return { userId: result.userId };
  }

  @Get('me')
  async me(@Req() req: Request) {
    const identityId = identityFromRequest(req);
    const profile = await this.users.getProfile(identityId);
    return profile;
  }

  @Put('me')
  async update(
    @Req() req: Request,
    @Body() body: { name?: string; dob?: string; gender?: string }
  ) {
    const identityId = identityFromRequest(req);
    const profile = await this.users.updateProfile(identityId, {
      name: body.name,
      dob: body.dob,
      gender: body.gender
    });
    return profile;
  }

  @Get('addresses')
  async listAddresses(@Req() req: Request) {
    const identityId = identityFromRequest(req);
    const addresses = await this.users.listAddresses(identityId);
    return addresses;
  }

  @Post('addresses')
  @HttpCode(201)
  async addAddress(
    @Req() req: Request,
    @Body()
    body: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pincode?: string;
      lat?: number;
      lng?: number;
      isDefault?: boolean;
    }
  ) {
    const identityId = identityFromRequest(req);
    const address = await this.users.addAddress(identityId, {
      line1: body.line1 ?? '',
      line2: body.line2,
      city: body.city ?? '',
      state: body.state,
      pincode: body.pincode ?? '',
      lat: body.lat,
      lng: body.lng,
      isDefault: body.isDefault
    });
    return address;
  }
}
