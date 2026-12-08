// Every platform permission. Roles are sets of these keys; the seed mirrors
// them into the Permission table. Labels live in the frontend translations.
export const PERMISSIONS = [
  "hotels.view",
  "hotels.approve",
  "hotels.suspend",
  "bookings.view",
  "bookings.cancel",
  "bookings.refund",
  "payments.view",
  "payments.review",
  "payouts.manage",
  "ledger.view",
  "reviews.moderate",
  "users.view",
  "users.suspend",
  "team.manage",
  "roles.manage",
  "content.manage",
  "coupons.manage",
  "settings.manage",
  "reports.view",
  "audit.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SUPER_ADMIN_ROLE = "super_admin";

type SystemRole = {
  key: string;
  nameAr: string;
  nameEn: string;
  permissions: readonly Permission[] | "all";
};

// Starting roles from the plan (section 2.2). Admins can edit them or add
// new ones later; super_admin always has every permission.
export const SYSTEM_ROLES: readonly SystemRole[] = [
  {
    key: SUPER_ADMIN_ROLE,
    nameAr: "مدير عام",
    nameEn: "Super Admin",
    permissions: "all",
  },
  {
    key: "admin",
    nameAr: "أدمن",
    nameEn: "Admin",
    permissions: PERMISSIONS.filter((p) => p !== "roles.manage"),
  },
  {
    key: "operations",
    nameAr: "العمليات",
    nameEn: "Operations",
    permissions: ["hotels.view", "hotels.approve", "hotels.suspend"],
  },
  {
    key: "support",
    nameAr: "الدعم الفني",
    nameEn: "Support",
    permissions: ["bookings.view", "bookings.cancel", "users.view"],
  },
  {
    key: "moderator",
    nameAr: "مراجعة المحتوى",
    nameEn: "Moderator",
    permissions: ["reviews.moderate"],
  },
  {
    key: "finance",
    nameAr: "محاسب المنصة",
    nameEn: "Finance",
    permissions: [
      "payments.view",
      "payments.review",
      "bookings.refund",
      "payouts.manage",
      "ledger.view",
      "reports.view",
    ],
  },
  {
    key: "content",
    nameAr: "المحتوى و SEO",
    nameEn: "Content / SEO",
    permissions: ["content.manage"],
  },
];
