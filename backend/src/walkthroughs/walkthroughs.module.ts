import { Module } from '@nestjs/common';
import { WalkthroughsService } from './walkthroughs.service';
import { WalkthroughsController } from './walkthroughs.controller';

@Module({
  controllers: [WalkthroughsController],
  providers: [WalkthroughsService],
})
export class WalkthroughsModule {}
