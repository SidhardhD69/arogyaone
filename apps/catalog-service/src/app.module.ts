import { Module } from '@nestjs/common';

import { CatalogController } from './catalog.controller';
import { CatalogService } from './application/catalog.service';
import { HealthController } from './health.controller';
import { getPool } from './infra/postgres/pool';
import { PgCategoryRepository } from './infra/postgres/category.repository';
import { PgProductRepository } from './infra/postgres/product.repository';

@Module({
  controllers: [CatalogController, HealthController],
  providers: [
    {
      provide: PgProductRepository,
      useFactory: () => new PgProductRepository(getPool('catalog'))
    },
    {
      provide: PgCategoryRepository,
      useFactory: () => new PgCategoryRepository(getPool('catalog'))
    },
    {
      provide: CatalogService,
      useFactory: (products: PgProductRepository, categories: PgCategoryRepository) =>
        new CatalogService(products, categories),
      inject: [PgProductRepository, PgCategoryRepository]
    }
  ]
})
export class AppModule {}
