import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'athlete@lionfitness.eg' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 6, example: 'StrongPass123!' })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({ example: 'Ahmed Hassan' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: '01080535726' })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'athlete@lionfitness.eg' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsString()
  password!: string;
}

export class OAuthUrlDto {
  @ApiProperty({ enum: ['google', 'facebook'], example: 'google' })
  @IsIn(['google', 'facebook'])
  provider!: 'google' | 'facebook';

  @ApiPropertyOptional({ example: 'http://localhost:3000/account' })
  @IsOptional()
  @IsString()
  redirectTo?: string;
}

export class OAuthExchangeDto {
  @ApiProperty({ description: 'Authorization code returned by Supabase OAuth redirect' })
  @IsString()
  code!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}
