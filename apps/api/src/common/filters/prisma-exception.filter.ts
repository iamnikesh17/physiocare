import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/** Maps known Prisma errors to meaningful HTTP responses instead of 500s. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    const mapping: Record<string, { status: number; message: string }> = {
      P2002: { status: HttpStatus.CONFLICT, message: 'A record with this value already exists' },
      P2003: { status: HttpStatus.BAD_REQUEST, message: 'Related record does not exist or is still in use' },
      P2025: { status: HttpStatus.NOT_FOUND, message: 'Record not found' },
      // Serializable transaction conflict (e.g. two simultaneous bookings for the same slot)
      P2034: { status: HttpStatus.CONFLICT, message: 'Conflicting update, please try again' },
    };

    const mapped = mapping[exception.code];
    if (!mapped) {
      this.logger.error(exception.message, exception.stack);
      response
        .status(HttpStatus.INTERNAL_SERVER_ERROR)
        .json({ statusCode: 500, message: 'Internal server error' });
      return;
    }

    response.status(mapped.status).json({
      statusCode: mapped.status,
      message: mapped.message,
      error: exception.code,
    });
  }
}
