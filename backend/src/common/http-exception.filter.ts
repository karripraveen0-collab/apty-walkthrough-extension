import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx   = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const req   = ctx.getRequest<FastifyRequest>();

    let status  = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let type    = 'unknown';

    if (exception instanceof HttpException) {
      status  = exception.getStatus();
      const r = exception.getResponse();
      message = typeof r === 'object' && 'message' in r
        ? (r as { message: string | string[] }).message
        : exception.message;

      if (status === 401)             type = 'auth';
      else if (status === 403)        type = 'forbidden';
      else if (status === 400 || status === 422) type = 'validation';
      else if (status === 404)        type = 'not_found';
      else if (status === 409)        type = 'conflict';
    } else {
      this.logger.error('Unhandled exception', exception);
    }

    void reply.status(status).send({ statusCode: status, type, message, path: req.url });
  }
}
