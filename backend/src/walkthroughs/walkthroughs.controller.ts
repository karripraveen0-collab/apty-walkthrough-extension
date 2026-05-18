import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Req, HttpCode } from '@nestjs/common';
import { JwtGuard } from '../auth/jwt.guard';
import { WalkthroughsService } from './walkthroughs.service';
import { CreateWalkthroughDto, UpdateWalkthroughDto } from './walkthroughs.dto';
import { AuthUser } from '../auth/jwt.strategy';

interface ReqWithUser extends Request { user: AuthUser; }

@Controller('walkthroughs')
@UseGuards(JwtGuard)
export class WalkthroughsController {
  constructor(private readonly svc: WalkthroughsService) {}

  @Post()
  create(@Req() req: ReqWithUser, @Body() dto: CreateWalkthroughDto) {
    return this.svc.create(req.user.id, dto);
  }

  /** GET /walkthroughs?origin=https://example.com&path=/dashboard */
  @Get()
  list(
    @Req() req: ReqWithUser,
    @Query('origin') origin?: string,
    @Query('path') path?: string,
  ) {
    return this.svc.list(req.user.id, origin, path);
  }

  @Get(':id')
  findOne(@Req() req: ReqWithUser, @Param('id') id: string) {
    return this.svc.findOne(id, req.user.id);
  }

  @Put(':id')
  update(@Req() req: ReqWithUser, @Param('id') id: string, @Body() dto: UpdateWalkthroughDto) {
    return this.svc.update(id, req.user.id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Req() req: ReqWithUser, @Param('id') id: string) {
    return this.svc.remove(id, req.user.id);
  }
}
