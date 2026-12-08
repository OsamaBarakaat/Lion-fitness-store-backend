import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthProvider, Customer } from '@prisma/client';
import { createHmac, scryptSync, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  LoginDto,
  OAuthExchangeDto,
  OAuthUrlDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private async syncCustomerFromSupabase(
    sbUser: {
      id: string;
      email?: string;
      app_metadata?: Record<string, unknown>;
      user_metadata?: Record<string, unknown>;
    },
    fallbackPhone?: string,
  ): Promise<Customer> {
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
    const resolvedPhone = fallbackPhone?.trim() || metaPhone?.trim() || undefined;

    const bySupabaseId = await this.prisma.customer.findUnique({
      where: { supabaseId: sbUser.id },
    });
    if (bySupabaseId) {
      return this.prisma.customer.update({
        where: { id: bySupabaseId.id },
        data: {
          email,
          fullName: fullName ?? undefined,
          avatarUrl: avatarUrl ?? undefined,
          phone: resolvedPhone ?? undefined,
          provider,
        },
      });
    }

    return this.prisma.customer.upsert({
      where: { email },
      update: {
        supabaseId: sbUser.id,
        fullName: fullName ?? undefined,
        avatarUrl: avatarUrl ?? undefined,
        phone: resolvedPhone ?? undefined,
        provider,
      },
      create: {
        supabaseId: sbUser.id,
        email,
        fullName,
        avatarUrl,
        phone: resolvedPhone ?? null,
        provider,
      },
    });
  }

  async register(dto: RegisterDto) {
    const cleanPhone = (dto.phone || '').trim();
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      throw new BadRequestException(
        'Phone number is required (at least 10 digits)',
      );
    }

    const { data, error } = await this.supabase.getClient().auth.signUp({
      email: dto.email,
      password: dto.password,
      options: {
        data: {
          full_name: dto.fullName,
          phone: cleanPhone,
        },
      },
    });

    if (error) {
      throw new BadRequestException(error.message);
    }

    const customer = data.user
      ? await this.syncCustomerFromSupabase(data.user, cleanPhone)
      : null;

    return {
      user: customer,
      session: data.session,
      requiresEmailConfirmation: !data.session,
    };
  }

  async login(dto: LoginDto) {
    const { data, error } = await this.supabase
      .getClient()
      .auth.signInWithPassword({
        email: dto.email,
        password: dto.password,
      });

    if (error || !data.user || !data.session) {
      throw new UnauthorizedException(
        error?.message || 'Invalid email or password',
      );
    }

    const customer = await this.syncCustomerFromSupabase(data.user);
    return { user: customer, session: data.session };
  }

  async getOAuthUrl(dto: OAuthUrlDto) {
    const defaultRedirect = `${this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000'}/account`;
    const { data, error } = await this.supabase
      .getClient()
      .auth.signInWithOAuth({
        provider: dto.provider,
        options: {
          redirectTo: dto.redirectTo || defaultRedirect,
        },
      });

    if (error || !data.url) {
      throw new BadRequestException(
        error?.message || `Failed to initiate ${dto.provider} OAuth`,
      );
    }

    return { provider: dto.provider, url: data.url };
  }

  async exchangeOAuthCode(dto: OAuthExchangeDto) {
    const { data, error } = await this.supabase
      .getClient()
      .auth.exchangeCodeForSession(dto.code);

    if (error || !data.user || !data.session) {
      throw new UnauthorizedException(
        error?.message || 'Failed to exchange OAuth code for session',
      );
    }

    const user = await this.syncCustomerFromSupabase(data.user);
    return { user, session: data.session };
  }

  async refreshSession(dto: RefreshTokenDto) {
    const { data, error } = await this.supabase
      .getClient()
      .auth.refreshSession({ refresh_token: dto.refreshToken });

    if (error || !data.session) {
      throw new UnauthorizedException(
        error?.message || 'Failed to refresh session',
      );
    }

    const user = data.user
      ? await this.syncCustomerFromSupabase(data.user)
      : null;
    return { user, session: data.session };
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, hash] = storedHash.split(':');
    if (!salt || !hash) return false;
    const derived = scryptSync(password, salt, 64);
    const hashBuf = Buffer.from(hash, 'hex');
    if (derived.length !== hashBuf.length) return false;
    return timingSafeEqual(derived, hashBuf);
  }

  private signAdminToken(userId: string): string {
    const secret =
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      'lion-fitness-admin-secret';
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
    ).toString('base64url');
    const sig = createHmac('sha256', secret).update(payload).digest('base64url');
    return `lfadmin.${payload}.${sig}`;
  }

  async adminLogin(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    // Designated Super Admin credentials
    if (email === 'lion@admin.com' && dto.password === 'lion12345') {
      const superAdmin = await this.prisma.user.upsert({
        where: { email: 'lion@admin.com' },
        update: {
          role: 'SUPER_ADMIN',
          isActive: true,
        },
        create: {
          email: 'lion@admin.com',
          fullName: 'Lion Super Admin',
          role: 'SUPER_ADMIN',
          provider: AuthProvider.EMAIL,
          isActive: true,
        },
        include: { customRole: true },
      });
      const access_token = this.signAdminToken(superAdmin.id);
      const { passwordHash: _, ...safeUser } = superAdmin;
      return {
        user: safeUser,
        session: { access_token },
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { customRole: true },
    });

    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    if (!this.verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    if (user.role !== 'SUPER_ADMIN') {
      throw new UnauthorizedException('Super Admin access required');
    }

    const access_token = this.signAdminToken(user.id);
    const { passwordHash: _, ...safeUser } = user;
    return {
      user: safeUser,
      session: { access_token },
    };
  }
}
