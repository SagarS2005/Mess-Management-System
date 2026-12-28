// Single source of truth for role names. These MUST match the Role enum in prisma/schema.prisma.
export const ROLES = Object.freeze({
    STUDENT: "STUDENT",
    MANAGER: "MANAGER",
    WARDEN: "WARDEN",
    ACCOUNTS: "ACCOUNTS"
});

export const ROLE_VALUES = Object.values(ROLES);

export const MEAL_TYPES = Object.freeze(["BREAKFAST", "LUNCH", "SNACKS", "DINNER"]);

export const COMPLAINT_STATUSES = Object.freeze(["PENDING", "IN_PROGRESS", "RESOLVED"]);
