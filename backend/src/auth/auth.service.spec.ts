import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { DB } from '../database/database.module';

const mockUser = { id: 'u1', email: 'a@b.com', passwordHash: '$2b$12$abc', createdAt: new Date() };

const db = {
  select: jest.fn().mockReturnThis(), from: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(), get: jest.fn(),
  insert: jest.fn().mockReturnThis(), values: jest.fn().mockReturnThis(), run: jest.fn(),
};

describe('AuthService', () => {
  let svc: AuthService;

  beforeEach(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DB, useValue: db },
        { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('tok') } },
      ],
    }).compile();
    svc = mod.get(AuthService);
    jest.clearAllMocks();
  });

  it('signup — creates user and returns token', async () => {
    db.get.mockReturnValueOnce(undefined);
    const r = await svc.signup({ email: 'new@b.com', password: 'password1' });
    expect(r.accessToken).toBe('tok');
  });

  it('signup — throws ConflictException if email taken', async () => {
    db.get.mockReturnValueOnce(mockUser);
    await expect(svc.signup({ email: 'a@b.com', password: 'password1' })).rejects.toThrow(ConflictException);
  });

  it('login — throws UnauthorizedException for unknown email', async () => {
    db.get.mockReturnValueOnce(undefined);
    await expect(svc.login({ email: 'x@b.com', password: 'pass' })).rejects.toThrow(UnauthorizedException);
  });

  it('login — throws UnauthorizedException for wrong password', async () => {
    db.get.mockReturnValueOnce(mockUser);
    await expect(svc.login({ email: 'a@b.com', password: 'wrongpass' })).rejects.toThrow(UnauthorizedException);
  });
});
