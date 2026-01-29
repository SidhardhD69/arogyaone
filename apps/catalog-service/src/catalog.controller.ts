import { Controller, Get, HttpException, HttpStatus, Param, Query } from '@nestjs/common';

import { CatalogService } from './application/catalog.service';

const toNumber = (value?: string, field?: string): number | undefined => {
  if (value === undefined) return undefined;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new HttpException(
      { code: 'INVALID_REQUEST', message: `${field ?? 'value'} must be a number` },
      HttpStatus.BAD_REQUEST
    );
  }
  return num;
};

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products')
  async listProducts(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('q') q?: string,
    @Query('categoryId') categoryId?: string,
    @Query('type') type?: string
  ) {
    return this.catalog.listProducts({
      page: toNumber(page, 'page'),
      pageSize: toNumber(pageSize, 'pageSize'),
      q,
      categoryId,
      type
    });
  }

  @Get('products/:id')
  async getProduct(@Param('id') id: string) {
    return this.catalog.getProduct(id);
  }

  @Get('categories')
  async listCategories() {
    return this.catalog.listCategories();
  }
}
