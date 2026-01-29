import { Pool } from 'pg';

export type ProductType = 'MEDICINE' | 'TEST' | 'PACKAGE';

export type ProductSummaryRecord = {
  id: string;
  type: ProductType;
  name: string;
  brandId: string | null;
  price: string;
  currency: string;
  requiresPrescription: boolean;
};

export type ProductDetailRecord = ProductSummaryRecord & {
  description: string | null;
  attributes: Record<string, unknown> | null;
};

export type ProductSummaryView = {
  productId: string;
  type: ProductType;
  name: string;
  brandId?: string;
  price: number;
  currency: string;
  requiresPrescription: boolean;
};

export type ProductDetailView = ProductSummaryView & {
  description?: string;
  attributes?: Record<string, unknown>;
};

export type ProductListResult = {
  items: ProductSummaryView[];
  pagination: { page: number; pageSize: number; total: number };
};

export type ProductListFilter = {
  page: number;
  pageSize: number;
  q?: string;
  categoryId?: string;
  type?: ProductType;
};

export interface ProductRepository {
  list(filter: ProductListFilter): Promise<ProductListResult>;
  getById(id: string): Promise<ProductDetailView | null>;
}

const schema = 'catalog';

export class PgProductRepository implements ProductRepository {
  constructor(private readonly pool: Pool) {}

  async list(filter: ProductListFilter): Promise<ProductListResult> {
    const { page, pageSize } = filter;
    const joins: string[] = [];
    const where: string[] = [];
    const values: Array<string | number> = [];
    let idx = 1;

    if (filter.categoryId) {
      joins.push(`INNER JOIN ${schema}.product_categories pc ON pc.product_id = p.id`);
      where.push(`pc.category_id = $${idx++}`);
      values.push(filter.categoryId);
    }

    if (filter.type) {
      where.push(`p.type = $${idx++}`);
      values.push(filter.type);
    }

    if (filter.q) {
      where.push(`p.name ILIKE $${idx++}`);
      values.push(`%${filter.q}%`);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const joinClause = joins.join(' ');

    const totalResult = await this.pool.query(`SELECT COUNT(*)::int AS count FROM ${schema}.products p ${joinClause} ${whereClause}`, values);
    const total = totalResult.rows[0]?.count ?? 0;

    const pagedValues = [...values, pageSize, (page - 1) * pageSize];
    const selectQuery = `SELECT p.id, p.type, p.name, p.brand_id AS "brandId", p.price, p.currency, p.requires_prescription AS "requiresPrescription"
      FROM ${schema}.products p ${joinClause} ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}`;
    const itemsResult = await this.pool.query(selectQuery, pagedValues);

    return {
      items: itemsResult.rows.map((row) => this.toSummary(row)),
      pagination: { page, pageSize, total }
    };
  }

  async getById(id: string): Promise<ProductDetailView | null> {
    const result = await this.pool.query(
      `SELECT p.id, p.type, p.name, p.brand_id AS "brandId", p.price, p.currency, p.requires_prescription AS "requiresPrescription",
              p.description, p.attributes
       FROM ${schema}.products p
       WHERE p.id = $1`,
      [id]
    );

    const row = result.rows[0] as ProductDetailRecord | undefined;
    if (!row) {
      return null;
    }
    return this.toDetail(row);
  }

  private toSummary(row: ProductSummaryRecord): ProductSummaryView {
    return {
      productId: row.id,
      type: row.type,
      name: row.name,
      brandId: row.brandId ?? undefined,
      price: Number(row.price),
      currency: row.currency,
      requiresPrescription: row.requiresPrescription
    };
  }

  private toDetail(row: ProductDetailRecord): ProductDetailView {
    return {
      ...this.toSummary(row),
      description: row.description ?? undefined,
      attributes: row.attributes ?? undefined
    };
  }
}
