import { prisma } from "./prisma.js";

export async function checkDatabaseReadiness() {
  // Probing a core table catches both connectivity failures and missing migrations.
  await prisma.$queryRaw`SELECT 1 FROM tb_portfolio_holdings LIMIT 1`;
}
