import {
  BadRequestException,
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
import { ContactMessageStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Client Messages')
@Controller('messages')
export class MessagesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a client message from storefront contact form' })
  create(
    @Body()
    body: {
      name: string;
      phone: string;
      email?: string;
      subject?: string;
      message: string;
    },
  ) {
    const name = (body.name || '').trim();
    const phone = (body.phone || '').trim();
    const message = (body.message || '').trim();
    if (!name || !phone || !message) {
      throw new BadRequestException('Name, phone, and message are required');
    }

    return this.prisma.contactMessage.create({
      data: {
        name,
        phone,
        email: body.email?.trim() || null,
        subject: body.subject?.trim() || null,
        message,
      },
    });
  }

  @Get()
  @ApiOperation({ summary: 'List all client contact messages (Control Panel)' })
  findAll(@Query('status') status?: ContactMessageStatus) {
    return this.prisma.contactMessage.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update message status or admin note' })
  update(
    @Param('id') id: string,
    @Body()
    body: {
      status?: ContactMessageStatus;
      adminNote?: string;
    },
  ) {
    return this.prisma.contactMessage.update({
      where: { id },
      data: {
        status: body.status,
        adminNote: body.adminNote,
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a client message' })
  remove(@Param('id') id: string) {
    return this.prisma.contactMessage.delete({ where: { id } });
  }
}
