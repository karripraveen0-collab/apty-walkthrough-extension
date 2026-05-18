import { Injectable, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DB, DrizzleDB } from '../database/database.module';
import { walkthroughs } from '../database/schema';
import { CreateWalkthroughDto, UpdateWalkthroughDto } from './walkthroughs.dto';

@Injectable()
export class WalkthroughsService {
  constructor(@Inject(DB) private readonly db: DrizzleDB) {}

  create(userId: string, dto: CreateWalkthroughDto) {
    const id  = randomUUID();
    const now = new Date();
    this.db.insert(walkthroughs).values({ id, userId, ...dto, createdAt: now, updatedAt: now }).run();
    return this.db.select().from(walkthroughs).where(eq(walkthroughs.id, id)).get();
  }

  list(userId: string, origin?: string, pathPattern?: string) {
    if (origin) {
      const conds = [eq(walkthroughs.userId, userId), eq(walkthroughs.origin, origin)];
      if (pathPattern) conds.push(eq(walkthroughs.pathPattern, pathPattern));
      return this.db.select().from(walkthroughs).where(and(...conds)).all();
    }
    return this.db.select().from(walkthroughs).where(eq(walkthroughs.userId, userId)).all();
  }

  findOne(id: string, userId: string) {
    const row = this.db.select().from(walkthroughs).where(eq(walkthroughs.id, id)).get();
    if (!row)              throw new NotFoundException(`Walkthrough ${id} not found`);
    if (row.userId !== userId) throw new ForbiddenException('You do not own this walkthrough');
    return row;
  }

  update(id: string, userId: string, dto: UpdateWalkthroughDto) {
    this.findOne(id, userId); // 404 / 403 check
    this.db.update(walkthroughs).set({ ...dto, updatedAt: new Date() }).where(eq(walkthroughs.id, id)).run();
    return this.db.select().from(walkthroughs).where(eq(walkthroughs.id, id)).get();
  }

  remove(id: string, userId: string) {
    this.findOne(id, userId); // 404 / 403 check
    this.db.delete(walkthroughs).where(eq(walkthroughs.id, id)).run();
    return { deleted: true };
  }
}
