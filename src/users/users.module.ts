import { Module } from '@nestjs/common';
import { PasswordResetsController } from './password-resets.controller';
import { RolesController } from './roles.controller';
import { UsersController } from './users.controller';

@Module({
  controllers: [UsersController, RolesController, PasswordResetsController],
})
export class UsersModule {}
