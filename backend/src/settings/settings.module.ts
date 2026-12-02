import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Setting } from './settings.entity';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { MarketingAutomationController } from './marketing-automation.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Setting])],
  controllers: [SettingsController, MarketingAutomationController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}