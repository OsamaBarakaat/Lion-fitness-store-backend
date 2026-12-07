import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClient | null = null;
  private adminClient: SupabaseClient | null = null;

  constructor(private readonly config: ConfigService) {
    const url = this.config.get<string>('SUPABASE_URL');
    const anonKey = this.config.get<string>('SUPABASE_ANON_KEY');
    const serviceRoleKey = this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (url && anonKey) {
      this.client = createClient(url, anonKey, {
        auth: { persistSession: false },
      });
    } else {
      this.logger.warn(
        'SUPABASE_URL or SUPABASE_ANON_KEY not set. Auth & Storage features require Supabase credentials.',
      );
    }

    if (url && serviceRoleKey) {
      this.adminClient = createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
  }

  getClient(): SupabaseClient {
    if (!this.client) {
      throw new Error(
        'Supabase client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in .env.',
      );
    }
    return this.client;
  }

  getAdminClient(): SupabaseClient {
    if (this.adminClient) return this.adminClient;
    return this.getClient();
  }

  isConfigured(): boolean {
    return Boolean(this.client);
  }
}
