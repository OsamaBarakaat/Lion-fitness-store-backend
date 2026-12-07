import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import {
  LoginDto,
  OAuthExchangeDto,
  OAuthUrlDto,
  RefreshTokenDto,
  RegisterDto,
} from './dto/auth.dto';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard';

@ApiTags('Auth (Supabase + Google/Facebook OAuth)')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user with email & password via Supabase' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Sign in with email & password via Supabase' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('admin-login')
  @ApiOperation({ summary: 'Sign in as Super Admin or Admin' })
  adminLogin(@Body() dto: LoginDto) {
    return this.authService.adminLogin(dto);
  }

  @Get('oauth/:provider')
  @ApiOperation({
    summary: 'Get free Supabase OAuth redirect URL for Google or Facebook',
  })
  getOAuthUrlGet(
    @Param('provider') provider: 'google' | 'facebook',
    @Query('redirectTo') redirectTo?: string,
  ) {
    return this.authService.getOAuthUrl({ provider, redirectTo });
  }

  @Post('oauth/url')
  @ApiOperation({
    summary: 'Generate Google or Facebook OAuth URL via Supabase',
  })
  getOAuthUrl(@Body() dto: OAuthUrlDto) {
    return this.authService.getOAuthUrl(dto);
  }

  @Post('oauth/exchange')
  @ApiOperation({
    summary: 'Exchange Supabase OAuth callback code for session & sync user',
  })
  exchangeOAuthCode(@Body() dto: OAuthExchangeDto) {
    return this.authService.exchangeOAuthCode(dto);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh Supabase access token' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshSession(dto);
  }

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  me(@Req() req: { user: unknown }) {
    return req.user;
  }
}
