import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  // Database
  DATABASE_HOST: z.string().default('localhost'),
  DATABASE_PORT: z.coerce.number().default(5432),
  DATABASE_NAME: z.string().default('ai_sales_crm'),
  DATABASE_USER: z.string().default('postgres'),
  DATABASE_PASSWORD: z.string().default('postgres'),
  
  // Redis
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  
  // AI Providers
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  GOOGLE_API_KEY: z.string().optional(),
  
  // Telegram
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  
  // App
  APP_PORT: z.coerce.number().default(3000),
  APP_HOST: z.string().default('localhost'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // JWT
  JWT_SECRET: z.string().default('dev-secret-change-in-production'),
  
  // Encryption
  ENCRYPTION_KEY: z.string().default('default-encryption-key-32-chars!'),
  
  // Logging
  LOG_LEVEL: z.string().default('info'),
  
  // Queue
  QUEUE_CONCURRENCY: z.coerce.number().default(10),
});

export type Config = z.infer<typeof configSchema>;

class ConfigService {
  private config: Config;
  private static instance: ConfigService;

  private constructor() {
    const parsed = configSchema.safeParse(process.env);
    
    if (!parsed.success) {
      console.error('Invalid environment configuration:', parsed.error.format());
      process.exit(1);
    }
    
    this.config = parsed.data;
  }

  static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  get<T extends keyof Config>(key: T): Config[T] {
    return this.config[key];
  }

  get database() {
    return {
      host: this.config.DATABASE_HOST,
      port: this.config.DATABASE_PORT,
      name: this.config.DATABASE_NAME,
      user: this.config.DATABASE_USER,
      password: this.config.DATABASE_PASSWORD,
    };
  }

  get redis() {
    return {
      host: this.config.REDIS_HOST,
      port: this.config.REDIS_PORT,
      password: this.config.REDIS_PASSWORD,
    };
  }

  get aiProviders() {
    return {
      openai: { apiKey: this.config.OPENAI_API_KEY, enabled: !!this.config.OPENAI_API_KEY },
      anthropic: { apiKey: this.config.ANTHROPIC_API_KEY, enabled: !!this.config.ANTHROPIC_API_KEY },
      google: { apiKey: this.config.GOOGLE_API_KEY, enabled: !!this.config.GOOGLE_API_KEY },
    };
  }

  get telegram() {
    return {
      botToken: this.config.TELEGRAM_BOT_TOKEN,
      enabled: !!this.config.TELEGRAM_BOT_TOKEN,
    };
  }

  get app() {
    return {
      port: this.config.APP_PORT,
      host: this.config.APP_HOST,
      env: this.config.NODE_ENV,
    };
  }

  get security() {
    return {
      jwtSecret: this.config.JWT_SECRET,
      encryptionKey: this.config.ENCRYPTION_KEY,
    };
  }

  get logging() {
    return {
      level: this.config.LOG_LEVEL,
    };
  }

  get queue() {
    return {
      concurrency: this.config.QUEUE_CONCURRENCY,
    };
  }

  isProduction(): boolean {
    return this.config.NODE_ENV === 'production';
  }

  isDevelopment(): boolean {
    return this.config.NODE_ENV === 'development';
  }

  isTest(): boolean {
    return this.config.NODE_ENV === 'test';
  }
}

export const config = ConfigService.getInstance();
