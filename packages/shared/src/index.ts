import { z } from "zod";

export const OFFICES = ["jakarta", "surabaya"] as const;
export const officeSchema = z.enum(OFFICES);
export type Office = z.infer<typeof officeSchema>;

export const permissionsSchema = z.object({
  canViewCharts: z.boolean(),
  canViewTable: z.boolean(),
  canViewComponentLibrary: z.boolean(),
  canManageUsers: z.boolean(),
});
export type Permissions = z.infer<typeof permissionsSchema>;

export const loginInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const userSummarySchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  offices: z.array(officeSchema),
  permissions: permissionsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isoDateOrDatetimeSchema = z.union([z.string().date(), z.string().datetime({ offset: true })]);

export function isIsoDateOnly(value: string): boolean {
  return DATE_ONLY_PATTERN.test(value);
}

export function parseIsoDateBound(value: string, bound: "start" | "end"): Date {
  if (DATE_ONLY_PATTERN.test(value)) {
    const start = new Date(`${value}T00:00:00.000Z`);
    return bound === "start" ? start : new Date(start.getTime() + 86_400_000);
  }
  return new Date(value);
}

export const salesSummaryQuerySchema = z
  .object({
    office: officeSchema.optional(),
    category: z.string().trim().min(1).optional(),
    from: isoDateOrDatetimeSchema.optional(),
    to: isoDateOrDatetimeSchema.optional(),
  })
  .refine(
    (data) => {
      if (!data.from || !data.to) {
        return true;
      }
      const fromMs = parseIsoDateBound(data.from, "start").getTime();
      const toMs = parseIsoDateBound(data.to, "end").getTime();
      return isIsoDateOnly(data.to) ? fromMs < toMs : fromMs <= toMs;
    },
    {
      message: "from must not be after to",
      path: ["from"],
    },
  );
export type SalesSummaryQuery = z.infer<typeof salesSummaryQuerySchema>;

export const salesMetricsSchema = z.object({
  revenue: z.number(),
  transactions: z.number().int().nonnegative(),
  unitsSold: z.number().int().nonnegative(),
});
export type SalesMetrics = z.infer<typeof salesMetricsSchema>;

export const salesTotalsSchema = salesMetricsSchema.extend({
  totalDiscount: z.number(),
});
export type SalesTotals = z.infer<typeof salesTotalsSchema>;

export const salesByMonthItemSchema = salesMetricsSchema.extend({
  month: z.string().regex(/^\d{4}-\d{2}$/),
});
export type SalesByMonthItem = z.infer<typeof salesByMonthItemSchema>;

export const salesByCategoryItemSchema = salesMetricsSchema.extend({
  category: z.string(),
});
export type SalesByCategoryItem = z.infer<typeof salesByCategoryItemSchema>;

export const salesByOfficeItemSchema = salesMetricsSchema.extend({
  officeCode: officeSchema,
  officeName: z.string(),
});
export type SalesByOfficeItem = z.infer<typeof salesByOfficeItemSchema>;

export const salesSummaryResponseSchema = z.object({
  totals: salesTotalsSchema,
  byMonth: z.array(salesByMonthItemSchema),
  byCategory: z.array(salesByCategoryItemSchema),
  byOffice: z.array(salesByOfficeItemSchema),
});
export type SalesSummaryResponse = z.infer<typeof salesSummaryResponseSchema>;

export const SALES_SORT_FIELDS = [
  "soldAt",
  "productName",
  "category",
  "quantity",
  "unitPrice",
  "discount",
  "total",
] as const;
export const salesSortBySchema = z.enum(SALES_SORT_FIELDS);
export type SalesSortBy = z.infer<typeof salesSortBySchema>;

export const SORT_ORDERS = ["asc", "desc"] as const;
export const sortOrderSchema = z.enum(SORT_ORDERS);
export type SortOrder = z.infer<typeof sortOrderSchema>;

export const salesListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  office: officeSchema.optional(),
  category: z.string().trim().min(1).optional(),
  sortBy: salesSortBySchema.default("soldAt"),
  sortOrder: sortOrderSchema.default("desc"),
});
export type SalesListQuery = z.infer<typeof salesListQuerySchema>;

export const salesItemSchema = z.object({
  id: z.string().uuid(),
  officeCode: officeSchema,
  officeName: z.string(),
  productName: z.string(),
  category: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().nonnegative(),
  discount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  soldAt: z.string().datetime(),
});
export type SalesItem = z.infer<typeof salesItemSchema>;

export const paginationSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});
export type Pagination = z.infer<typeof paginationSchema>;

export const salesPaginationSchema = paginationSchema;
export type SalesPagination = Pagination;

export const salesListResponseSchema = z.object({
  data: z.array(salesItemSchema),
  pagination: salesPaginationSchema,
});
export type SalesListResponse = z.infer<typeof salesListResponseSchema>;

export const usersListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  office: officeSchema.optional(),
});
export type UsersListQuery = z.infer<typeof usersListQuerySchema>;

export const usersListResponseSchema = z.object({
  data: z.array(userSummarySchema),
  pagination: paginationSchema,
});
export type UsersListResponse = z.infer<typeof usersListResponseSchema>;

export const userResponseSchema = z.object({
  user: userSummarySchema,
});
export type UserResponse = z.infer<typeof userResponseSchema>;

function normalizeOffices(value: readonly Office[]): Office[] {
  const selected = new Set(value);
  return OFFICES.filter((office) => selected.has(office));
}

export const createUserInputSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  permissions: permissionsSchema
    .partial()
    .optional()
    .transform((value) => ({
      canViewCharts: value?.canViewCharts ?? false,
      canViewTable: value?.canViewTable ?? false,
      canViewComponentLibrary: value?.canViewComponentLibrary ?? false,
      canManageUsers: value?.canManageUsers ?? false,
    })),
  offices: z.array(officeSchema).optional().default([]).transform(normalizeOffices),
});
export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const updateUserInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    password: z.string().min(8).optional(),
    permissions: permissionsSchema.partial().optional(),
    offices: z
      .array(officeSchema)
      .optional()
      .transform((value) => (value === undefined ? undefined : normalizeOffices(value))),
  })
  .refine(
    (data) => {
      const hasPermissions =
        data.permissions !== undefined &&
        Object.values(data.permissions).some((value) => value !== undefined);
      return (
        data.email !== undefined ||
        data.password !== undefined ||
        hasPermissions ||
        data.offices !== undefined
      );
    },
    {
      message: "At least one field must be provided to update",
    },
  );
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;
