import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Database unavailable',
      });
    }
    return {
      success: true,
      message: 'Service healthy',
      data: { status: 'ok', database: 'up' },
    };
  }
}
