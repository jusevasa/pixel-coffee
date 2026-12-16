import {
  BadRequestException,
  INestApplication,
  LogLevel,
  ValidationError,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppConfig } from '@/config/app-config';
import { loadConfig } from '@/config/load-config';
import { AppErrors } from '@/shared/errors/app-errors';
import { AllExceptionsFilter } from '@/shared/http/all-exceptions.filter';
import { originVerifyMiddleware } from '@/shared/http/origin-verify.middleware';
import { requestLoggerMiddleware } from '@/shared/http/request-logger.middleware';
import { ProviderOverride } from '@/shared/interfaces/provider-override.interface';
import { AppModule } from './app.module';

export interface AppOverrides {
  config?: Partial<AppConfig>;
  providers?: ProviderOverride[];
}

function collectFields(
  errors: ValidationError[],
  parentPath: string,
  fields: Record<string, string>,
): void {
  for (const error of errors) {
    const path = parentPath ? `${parentPath}.${error.property}` : error.property;
    const [first] = Object.values(error.constraints ?? {});
    if (first !== undefined && !(path in fields)) fields[path] = first;
    collectFields(error.children ?? [], path, fields);
  }
}

function validationException(errors: ValidationError[]): BadRequestException {
  const fields: Record<string, string> = {};
  collectFields(errors, '', fields);
  return new BadRequestException({ message: AppErrors.validation(fields).message, fields });
}

export function configureApp(app: NestExpressApplication, config: AppConfig): void {
  if (config.trustProxy) app.set('trust proxy', 1);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.use(requestLoggerMiddleware());
  app.use(
    helmet({
      frameguard: { action: 'deny' },
      hsts: { maxAge: 31536000, includeSubDomains: true },
      contentSecurityPolicy: {
        directives: {
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
        },
      },
    }),
  );
  app.use('/api', originVerifyMiddleware(config.originVerifySecret));
  app.useBodyParser('json', { limit: '16kb' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationException,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Pixel Coffee API').setVersion('1.0').addBearerAuth().build(),
  );
  SwaggerModule.setup('api/docs', app, document);
}

export async function createApp(overrides: AppOverrides = {}): Promise<INestApplication> {
  const config: AppConfig = { ...loadConfig(process.env), ...overrides.config };
  const logger: LogLevel[] | undefined = config.nodeEnv === 'test' ? ['error', 'warn'] : undefined;
  const providers = overrides.providers ?? [];
  let app: NestExpressApplication;
  if (providers.length === 0) {
    app = await NestFactory.create<NestExpressApplication>(AppModule.register(config), {
      logger,
    });
  } else {
    const { Test } = await import('@nestjs/testing');
    let builder = Test.createTestingModule({ imports: [AppModule.register(config)] });
    for (const { provide, useValue } of providers) {
      builder = builder.overrideProvider(provide).useValue(useValue);
    }
    const moduleRef = await builder.compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger });
  }
  configureApp(app, config);
  await app.init();
  return app;
}
