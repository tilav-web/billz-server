import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class ParseUuidPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    if (!value || !UUID_RE.test(value)) {
      throw new BadRequestException({
        code: 'INVALID_UUID',
        message: `Parametr "${metadata.data ?? 'id'}" UUID emas`,
      });
    }
    return value;
  }
}
