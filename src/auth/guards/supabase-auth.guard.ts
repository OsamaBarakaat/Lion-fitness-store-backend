import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthProvider } from '@prisma/client';
import { createHmac } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Empty Bearer token');
    }

    // Support Super Admin / Admin signed token
    if (token.startsWith('lfadmin.')) {
      const parts = token.split('.');
      if (parts.length !== 3) {
        throw new UnauthorizedException('Invalid admin token');
      }
      const [, payloadB64, sig] = parts;
      const secret =
        this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
        'lion-fitness-admin-secret';
      const expectedSig = createHmac('sha256', secret)
        .update(payloadB64)
        .digest('base64url');
      if (sig !== expectedSig) {
        throw new UnauthorizedException('Invalid admin token signature');
      }
      const decoded = JSON.parse(
        Buffer.from(payloadB64, 'base64url').toString('utf8'),
      ) as { sub: string; exp: number };
      if (!decoded.exp || decoded.exp < Date.now()) {
        throw new UnauthorizedException('Admin session expired');
      }
      const adminUser = await this.prisma.user.findUnique({
        where: { id: decoded.sub },
        include: { customRole: true },
      });
      if (!adminUser || !adminUser.isActive) {
        throw new UnauthorizedException('Admin account disabled');
      }
      const { passwordHash: _, ...safeUser } = adminUser;
      req.user = safeUser;
      return true;
    }

    const { data, error } = await this.supabase.getClient().auth.getUser(token);
    if (error || !data.user) {
      throw new UnauthorizedException('Invalid or expired Supabase session');
    }

    const sbUser = data.user;
    const rawProvider = String(
      sbUser.app_metadata?.provider || 'email',
    ).toUpperCase();
    const provider: AuthProvider =
      rawProvider === 'GOOGLE'
        ? AuthProvider.GOOGLE
        : rawProvider === 'FACEBOOK'
          ? AuthProvider.FACEBOOK
          : AuthProvider.EMAIL;

    const email = (
      sbUser.email ?? `${sbUser.id}@oauth.lionfitness.eg`
    ).toLowerCase();
    const fullName =
      (sbUser.user_metadata?.full_name as string | undefined) ||
      (sbUser.user_metadata?.name as string | undefined) ||
      null;
    const avatarUrl =
      (sbUser.user_metadata?.avatar_url as string | undefined) ||
      (sbUser.user_metadata?.picture as string | undefined) ||
      null;
    const metaPhone =
      (sbUser.user_metadata?.phone as string | undefined) || undefined;

    const existing = await this.prisma.customer.findUnique({
      where: { supabaseId: sbUser.id },
    });

    const dbCustomer = existing
      ? await this.prisma.customer.update({
          where: { id: existing.id },
          data: {
            email,
            fullName: fullName ?? undefined,
            avatarUrl: avatarUrl ?? undefined,
            phone: existing.phone || metaPhone || undefined,
            provider,
          },
        })
      : await this.prisma.customer.upsert({
          where: { email },
          update: {
            supabaseId: sbUser.id,
            fullName: fullName ?? undefined,
            avatarUrl: avatarUrl ?? undefined,
            phone: metaPhone ?? undefined,
            provider,
          },
          create: {
            supabaseId: sbUser.id,
            email,
            fullName,
            avatarUrl,
            phone: metaPhone ?? null,
            provider,
          },
        });

    if (!dbCustomer.isActive) {
      throw new UnauthorizedException('Customer account is disabled');
    }

    req.user = dbCustomer;
    return true;
  }
}
