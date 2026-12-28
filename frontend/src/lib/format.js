// API calendar dates arrive as UTC midnight, so they are formatted in UTC to avoid shifting a day.
export const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const rupees = (value) => `₹${Number(value ?? 0).toLocaleString("en-IN")}`;

export const titleCase = (value = "") =>
  value.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const leaveDays = (leave) =>
  Math.round((new Date(leave.endDate) - new Date(leave.startDate)) / 86_400_000) + 1;

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
