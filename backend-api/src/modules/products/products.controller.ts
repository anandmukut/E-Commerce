import { Request, Response } from 'express';
import { productsService } from './products.service';
import { ResponseUtil } from '../../utils/apiResponse';

export class ProductsController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const { search, q, category, minPrice, maxPrice, sortBy, page, limit } = req.query as any;

      const result = await productsService.getProducts({
        search: (search || q) as string | undefined,
        category: category as string | undefined,
        minPrice: minPrice !== undefined ? Number(minPrice) : undefined,
        maxPrice: maxPrice !== undefined ? Number(maxPrice) : undefined,
        sortBy: sortBy as any,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
      });

      ResponseUtil.success(res, result, 'Products retrieved successfully');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const product = await productsService.getProductById(req.params.id);
      if (!product) {
        ResponseUtil.error(res, `Product '${req.params.id}' not found`, 404);
        return;
      }
      ResponseUtil.success(res, product, 'Product details with live inventory status');
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 500);
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const product = await productsService.createProduct(req.body);
      ResponseUtil.success(res, product, 'Product created successfully', 201);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const updated = await productsService.updateProduct(req.params.id, req.body);
      ResponseUtil.success(res, updated, 'Product updated successfully', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      await productsService.deleteProduct(req.params.id);
      ResponseUtil.success(res, { deleted: true, id: req.params.id }, 'Product successfully deleted', 200);
    } catch (err: any) {
      ResponseUtil.error(res, err.message, 400);
    }
  }
}

export const productsController = new ProductsController();
