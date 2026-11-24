import prisma from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import { getActiveKostId } from "@/src/lib/kost-context"

export async function getAllExpenses() {
  const kostId = await getActiveKostId()
  if (!kostId) return []

  return await prisma.expense.findMany({
    where: { kostId },
    orderBy: { date: "desc" },
  })
}

export async function createExpense(data: Prisma.ExpenseCreateInput) {
  const kostId = await getActiveKostId()
  if (!kostId) {
    throw new Error("Akun Anda belum terhubung dengan data Kost.")
  }

  return await prisma.expense.create({
    data: {
      ...data,
      kost: { connect: { id: kostId } },
    },
  })
}

export async function deleteExpense(id: string) {
  const kostId = await getActiveKostId()
  const existing = await prisma.expense.findFirst({
    where: { id, ...(kostId ? { kostId } : {}) }
  })
  if (!existing) {
    throw new Error("Data pengeluaran tidak ditemukan atau bukan milik kost Anda.")
  }

  return await prisma.expense.delete({
    where: { id },
  })
}
