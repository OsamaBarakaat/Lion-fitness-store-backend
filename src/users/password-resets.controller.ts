import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResetRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Reset Password Requests')
@Controller('password-resets')
export class PasswordResetsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all client password reset requests' })
  findAll(@Query('status') status?: ResetRequestStatus) {
    return this.prisma.passwordResetRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Submit a forgot-password request from client' })
  create(
    @Body()
    body: {
      email: string;
      fullName?: string;
      phone?: string;
      note?: string;
    },
  ) {
    return this.prisma.passwordResetRequest.create({
      data: {
        email: body.email.trim().toLowerCase(),
        fullName: body.fullName,
        phone: body.phone,
        note: body.note,
      },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update reset password request status (RESOLVED / DISMISSED / PENDING)' })
  update(
    @Param('id') id: string,
    @Body() body: { status: ResetRequestStatus; resolvedBy?: string },
  ) {
    return this.prisma.passwordResetRequest.update({
      where: { id },
      data: {
        status: body.status,
        resolvedBy: body.resolvedBy,
        resolvedAt:
          body.status === ResetRequestStatus.RESOLVED ? new Date() : null,
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a reset password request' })
  remove(@Param('id') id: string) {
    return this.prisma.passwordResetRequest.delete({ where: { id } });
  }
}
