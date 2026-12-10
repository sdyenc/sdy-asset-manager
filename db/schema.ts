import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    kind: text('kind').notNull().default('custom'),
    color: text('color').notNull().default('emerald'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [uniqueIndex('idx_categories_name').on(table.name)],
);

export const assets = sqliteTable(
  'assets',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    managementNo: text('management_no').notNull(),
    name: text('name').notNull(),
    specification: text('specification'),
    purchaseDate: text('purchase_date'),
    purchasePrice: integer('purchase_price'),
    currentLocation: text('current_location'),
    manager: text('manager'),
    status: text('status').notNull().default('보관 중'),
    note: text('note'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_assets_management_no').on(table.managementNo),
    index('idx_assets_category_id').on(table.categoryId),
    index('idx_assets_current_location').on(table.currentLocation),
  ],
);

export const assetMovements = sqliteTable(
  'asset_movements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    assetRef: text('asset_ref').notNull(),
    location: text('location').notNull(),
    startDate: text('start_date'),
    endDate: text('end_date'),
    note: text('note'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_asset_movements_asset_ref').on(table.assetRef)],
);

export const vehicleOverrides = sqliteTable('vehicle_overrides', {
  sourceRegistrationNo: text('source_registration_no').primaryKey(),
  dataJson: text('data_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const pcOverrides = sqliteTable('pc_overrides', {
  sourceId: text('source_id').primaryKey(),
  managementNo: text('management_no').notNull().unique(),
  dataJson: text('data_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const registeredAssets = sqliteTable(
  'registered_assets',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(),
    managementNo: text('management_no').notNull(),
    dataJson: text('data_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_registered_assets_number').on(
      table.kind,
      table.managementNo,
    ),
  ],
);

export const vehicleRepairs = sqliteTable(
  'vehicle_repairs',
  {
    id: text('id').primaryKey(),
    assetRef: text('asset_ref').notNull(),
    repairDate: text('repair_date').notNull(),
    description: text('description').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_vehicle_repairs_asset_ref').on(table.assetRef),
    uniqueIndex('idx_vehicle_repairs_unique').on(
      table.assetRef,
      table.repairDate,
      table.description,
    ),
  ],
);
