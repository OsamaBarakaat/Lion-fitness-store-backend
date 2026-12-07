import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseService } from '../supabase/supabase.service';

@ApiTags('Media Upload (Supabase Storage)')
@Controller('upload')
export class UploadController {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Upload an image to Supabase Storage bucket' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }
    if (!this.supabase.isConfigured()) {
      throw new BadRequestException(
        'Supabase Storage is not configured. Set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in .env, or paste an image URL directly.',
      );
    }

    const bucket =
      this.config.get<string>('SUPABASE_STORAGE_BUCKET') || 'lion-fitness-media';
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `uploads/${Date.now()}-${safeName}`;

    const client = this.supabase.getAdminClient();
    const { error } = await client.storage
      .from(bucket)
      .upload(path, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      throw new BadRequestException(`Supabase upload failed: ${error.message}`);
    }

    const { data } = client.storage.from(bucket).getPublicUrl(path);
    return { url: data.publicUrl, path };
  }
}
