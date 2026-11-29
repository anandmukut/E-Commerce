import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { ResponseUtil } from '../utils/apiResponse';

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  logger.error('Unhandled Exception caught by middleware', {
    message: err.message,
    stack: err.stack,
  });

  const statusCode = err.statusCode || (err.status ? Number(err.status) : 500);
  const message = err.isOperational ? err.message : 'Internal Server Error';

  ResponseUtil.error(res, message, statusCode, process.env.NODE_ENV === 'development' ? err.stack : undefined);
};
