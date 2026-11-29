import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ResponseUtil } from '../utils/apiResponse';

export const validate = (schema: AnyZodObject) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        ResponseUtil.error(
          res,
          'Validation failed',
          400,
          error.errors.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          }))
        );
        return;
      }
      ResponseUtil.error(res, 'Internal validation error', 500);
    }
  };
};
