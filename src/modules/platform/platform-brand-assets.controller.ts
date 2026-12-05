import { BadRequestException, Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { RoleName } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { RateLimit } from '../../common/security/rate-limit.decorator';
import { AvatarStorageService, MAX_COVER_FILE_SIZE_BYTES } from '../profile/avatar-storage.service';
import type { UploadedAvatarFile } from '../profile/types/avatar-upload.types';

@ApiTags('Admin Platform')
@ApiBearerAuth()
@Controller('admin/platform/brand-assets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleName.platform_admin)
@RateLimit({ identity: 'user', limit: 10, name: 'admin-brand-assets', windowSeconds: 60 })
export class PlatformBrandAssetsController {
  constructor(private readonly storage: AvatarStorageService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_COVER_FILE_SIZE_BYTES, files: 1 } }))
  async upload(@UploadedFile() file?: UploadedAvatarFile) {
    if (!file) throw new BadRequestException('Image file is required');
    const stored = await this.storage.uploadBrandAsset(file);
    // Assets are immutable; publishing still requires the existing policy revision workflow.
    return { url: stored.url };
  }
}
