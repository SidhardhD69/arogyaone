import { Pool } from 'pg';

export type CategoryRecord = {
  id: string;
  name: string;
  parentId: string | null;
};

export type CategoryView = {
  categoryId: string;
  name: string;
  parentId?: string;
};

export interface CategoryRepository {
  list(): Promise<CategoryView[]>;
}

const schema = 'catalog';

export class PgCategoryRepository implements CategoryRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<CategoryView[]> {
    const result = await this.pool.query(
      `SELECT id, name, parent_id AS "parentId" FROM ${schema}.categories ORDER BY name ASC`
    );
    return result.rows.map((row: CategoryRecord) => ({
      categoryId: row.id,
      name: row.name,
      parentId: row.parentId ?? undefined
    }));
  }
}
