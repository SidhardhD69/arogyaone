import { HttpException, HttpStatus } from '@nestjs/common';
import { CategoryRepository } from '../infra/postgres/category.repository';
import { ProductRepository, ProductType, ProductListResult, ProductDetailView } from '../infra/postgres/product.repository';

export type ListProductsParams = {
  page?: number;
  pageSize?: number;
  q?: string;
  categoryId?: string;
  type?: string;
};

const allowedTypes: ProductType[] = ['MEDICINE', 'TEST', 'PACKAGE'];

export class CatalogService {
  constructor(private readonly products: ProductRepository, private readonly categories: CategoryRepository) {}

  async listProducts(params: ListProductsParams): Promise<ProductListResult> {
    const page = this.parsePage(params.page);
    const pageSize = this.parsePageSize(params.pageSize);
    const type = this.parseType(params.type);

    return this.products.list({
      page,
      pageSize,
      q: params.q?.trim() || undefined,
      categoryId: params.categoryId,
      type
    });
  }

  async getProduct(productId: string): Promise<ProductDetailView> {
    if (!productId?.trim()) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'product id is required' }, HttpStatus.BAD_REQUEST);
    }
    const found = await this.products.getById(productId);
    if (!found) {
      throw new HttpException({ code: 'NOT_FOUND', message: 'Product not found' }, HttpStatus.NOT_FOUND);
    }
    return found;
  }

  async listCategories(): Promise<Awaited<ReturnType<CategoryRepository['list']>>> {
    return this.categories.list();
  }

  private parsePage(value?: number): number {
    const page = value ?? 1;
    if (!Number.isInteger(page) || page < 1) {
      throw new HttpException({ code: 'INVALID_REQUEST', message: 'page must be >= 1' }, HttpStatus.BAD_REQUEST);
    }
    return page;
  }

  private parsePageSize(value?: number): number {
    const pageSize = value ?? 20;
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      throw new HttpException(
        { code: 'INVALID_REQUEST', message: 'pageSize must be between 1 and 100' },
        HttpStatus.BAD_REQUEST
      );
    }
    return pageSize;
  }

  private parseType(value?: string): ProductType | undefined {
    if (!value) return undefined;
    if (allowedTypes.includes(value as ProductType)) {
      return value as ProductType;
    }
    throw new HttpException(
      { code: 'INVALID_REQUEST', message: 'type must be MEDICINE, TEST, or PACKAGE' },
      HttpStatus.BAD_REQUEST
    );
  }
}
