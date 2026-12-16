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
