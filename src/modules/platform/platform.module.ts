import { Module } from "@nestjs/common";
import { PrismaModule } from "../../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import {
  AdminPlatformSettingsController,
  PublicPlatformSettingsController,
} from "./platform-settings.controller";
import { AvatarStorageService } from '../profile/avatar-storage.service';
import { PlatformBrandAssetsController } from './platform-brand-assets.controller';
import { PlatformSettingsService } from "./platform-settings.service";
@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    AdminPlatformSettingsController,
    PublicPlatformSettingsController,
    PlatformBrandAssetsController,
  ],
  providers: [PlatformSettingsService, AvatarStorageService],
  exports: [PlatformSettingsService],
})
export class PlatformModule {}
