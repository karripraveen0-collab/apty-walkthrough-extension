import { Injectable, ConflictException, UnauthorizedException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DB, DrizzleDB } from '../database/database.module';
import { users } from '../database/schema';
import { SignupDto, LoginDto } from './auth.dto';

export interface JwtPayload { sub: string; email: string; }

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: DrizzleDB,
    private readonly jwt: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const exists = this.db.select().from(users).where(eq(users.email, dto.email)).get();
    if (exists) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const id = randomUUID(); // generate once, use for both insert AND jwt sub

    this.db.insert(users).values({
      id,
      email: dto.email,
      passwordHash,
      createdAt: new Date(),
    }).run();

    return { accessToken: this.jwt.sign({ sub: id, email: dto.email } satisfies JwtPayload) };
  }

  async login(dto: LoginDto) {
    const user = this.db.select().from(users).where(eq(users.email, dto.email)).get();

    // Always hash to prevent timing attacks even when user not found
    if (!user) {
      await bcrypt.hash(dto.password, 12);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    return { accessToken: this.jwt.sign({ sub: user.id, email: user.email } satisfies JwtPayload) };
  }
}
