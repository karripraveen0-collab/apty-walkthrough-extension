import { Test } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { WalkthroughsService } from './walkthroughs.service';
import { DB } from '../database/database.module';

const WT = { id: 'wt1', userId: 'u1', title: 'T', origin: 'https://x.com', pathPattern: '/', steps: [], createdAt: new Date(), updatedAt: new Date() };

const db = {
  select: jest.fn().mockReturnThis(), from: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(), get: jest.fn(), all: jest.fn(),
  insert: jest.fn().mockReturnThis(), values: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(), run: jest.fn(),
};

describe('WalkthroughsService', () => {
  let svc: WalkthroughsService;

  beforeEach(async () => {
    const mod = await Test.createTestingModule({
      providers: [WalkthroughsService, { provide: DB, useValue: db }],
    }).compile();
    svc = mod.get(WalkthroughsService);
    jest.clearAllMocks();
  });

  it('findOne — returns walkthrough for owner', () => {
    db.get.mockReturnValueOnce(WT);
    expect(svc.findOne('wt1', 'u1')).toEqual(WT);
  });

  it('findOne — throws 404 when not found', () => {
    db.get.mockReturnValueOnce(undefined);
    expect(() => svc.findOne('x', 'u1')).toThrow(NotFoundException);
  });

  it('findOne — throws 403 when not owner', () => {
    db.get.mockReturnValueOnce(WT);
    expect(() => svc.findOne('wt1', 'other')).toThrow(ForbiddenException);
  });

  it('remove — deletes owned walkthrough', () => {
    db.get.mockReturnValueOnce(WT);
    expect(svc.remove('wt1', 'u1')).toEqual({ deleted: true });
  });

  it('remove — throws 403 for non-owner', () => {
    db.get.mockReturnValueOnce(WT);
    expect(() => svc.remove('wt1', 'other')).toThrow(ForbiddenException);
  });
});
