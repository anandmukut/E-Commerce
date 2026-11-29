import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string | any;
  instanceId?: string;
  timestamp: string;
}

export class ResponseUtil {
  static success<T>(res: Response, data: T, message = 'Success', statusCode = 200): Response {
    const payload: ApiResponse<T> = {
      success: true,
      message,
      data,
      instanceId: process.env.INSTANCE_ID || 'instance-unknown',
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }

  static error(res: Response, message = 'An error occurred', statusCode = 500, errorDetails?: any): Response {
    const payload: ApiResponse = {
      success: false,
      message,
      error: errorDetails || message,
      instanceId: process.env.INSTANCE_ID || 'instance-unknown',
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }
}
