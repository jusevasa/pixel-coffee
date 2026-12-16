import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { AppErrors } from '@/shared/errors/app-errors';

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;

@Injectable()
export class SlugPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    if (SLUG_PATTERN.test(value)) return value;
    const field = metadata.data ?? 'slug';
    throw new BadRequestException({
      message: AppErrors.validation({}).message,
      fields: { [field]: 'El identificador no es válido' },
    });
  }
}
