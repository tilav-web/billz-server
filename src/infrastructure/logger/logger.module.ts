import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import type { IncomingMessage, ServerResponse } from 'http';

import { AppConfig } from '../../config/app.config';

type RequestWithId = IncomingMessage & {
  id?: string;
  ip?: string;
};

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const app = config.get<AppConfig>('app');
        if (!app) {
          throw new Error('App config is not loaded');
        }

        const isProd = app.env === 'production';
        const isTest = app.env === 'test';

        return {
          pinoHttp: {
            level: app.logLevel,
            transport:
              !isProd && !isTest
                ? {
                    target: 'pino-pretty',
                    options: {
                      colorize: true,
                      singleLine: true,
                      translateTime: 'SYS:HH:MM:ss.l',
                      ignore: 'pid,hostname,req.headers,res.headers',
                    },
                  }
                : undefined,
            genReqId: (req: IncomingMessage) => (req as RequestWithId).id ?? 'unknown',
            customProps: (req: IncomingMessage) => ({
              requestId: (req as RequestWithId).id,
            }),
            serializers: {
              req: (req: IncomingMessage) => {
                const r = req as RequestWithId;
                return {
                  id: r.id,
                  method: r.method,
                  url: r.url,
                  ip: r.ip,
                };
              },
              res: (res: ServerResponse) => ({
                statusCode: res.statusCode,
              }),
            },
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
                'req.body.pin',
                'req.body.code',
                'req.body.new_password',
                'req.body.current_password',
              ],
              remove: true,
            },
          },
        };
      },
    }),
  ],
})
export class LoggerModule {}
