import prisma from "@/lib/prisma"
import { getActiveKostId } from "@/src/lib/kost-context"

export async function getDashboardStats() {
  const kostId = await getActiveKostId()
  if (!kostId) {
    return {
      totalRooms: 0,
      emptyRooms: 0,
      occupiedRooms: 0,
      totalTenants: 0,
      revenue: 0,
      cashRevenue: 0,
      expenses: 0,
    }
  }

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Tanggal awal dan akhir bulan berjalan
  const startDate = new Date(currentYear, currentMonth - 1, 1)
  const endDate = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999)

  // Indeks bulan berjalan dalam hitungan total bulan (contoh: 2026 * 12 + 9 untuk Oktober 2026)
  const currentMonthIndex = (currentYear * 12) + (currentMonth - 1)

  // Ambil data ruangan, penghuni, pembayaran lunas, dan pengeluaran secara paralel (terfilter per kostId)
  const [totalRooms, emptyRooms, occupiedRooms, totalTenants, paidPayments, currentMonthCash, currentMonthExpenses] = await Promise.all([
    prisma.room.count({ where: { kostId } }),
    prisma.room.count({ where: { kostId, status: "KOSONG" } }),
    prisma.room.count({ where: { kostId, status: "TERISI" } }),
    prisma.tenant.count({ where: { status: "AKTIF", room: { kostId } } }),
    // Ambil semua pembayaran yang berstatus LUNAS atau SEBAGIAN untuk dihitung prorata
    // Kecualikan reservasi yang sedang diajukan batal atau sudah direfund
    prisma.payment.findMany({
      where: {
        status: { in: ["LUNAS", "SEBAGIAN"] },
        tenant: { room: { kostId } },
        OR: [
          { refundStatus: null },
          { refundStatus: { notIn: ["REQUESTED", "APPROVED"] } },
        ],
      },
      select: {
        month: true,
        year: true,
        durationMonth: true,
        amount: true,
        paidAmount: true,
        status: true,
      }
    }),
    // Uang kas masuk baru tepat di bulan ini (opsional untuk informasi arus kas)
    prisma.payment.aggregate({
      where: {
        month: currentMonth,
        year: currentYear,
        status: "LUNAS",
        tenant: { room: { kostId } },
        OR: [
          { refundStatus: null },
          { refundStatus: { notIn: ["REQUESTED", "APPROVED"] } },
        ],
      },
      _sum: { amount: true },
    }),
    // Pengeluaran operasional bulan ini
    prisma.expense.aggregate({
      where: {
        kostId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      _sum: { amount: true },
    })
  ])

  let proratedRevenue = 0
  for (const p of paidPayments) {
    const duration = p.durationMonth && p.durationMonth > 0 ? p.durationMonth : 1
    const startIndex = (p.year * 12) + (p.month - 1)
    const endIndex = startIndex + duration

    if (currentMonthIndex >= startIndex && currentMonthIndex < endIndex) {
      const effectiveAmount = p.status === "LUNAS" ? p.amount : (p.paidAmount || 0)
      if (effectiveAmount > 0) {
        proratedRevenue += (effectiveAmount / duration)
      }
    }
  }

  return {
    totalRooms,
    emptyRooms,
    occupiedRooms,
    totalTenants,
    revenue: Math.round(proratedRevenue),
    cashRevenue: currentMonthCash._sum.amount || 0,
    expenses: currentMonthExpenses._sum.amount || 0,
  }
}

export async function getRevenueChartData() {
  const kostId = await getActiveKostId()
  const currentYear = new Date().getFullYear()
  const currentMonth = new Date().getMonth() + 1

  const monthlyData = Array.from({ length: 12 }, (_, i) => ({
    name: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"][i],
    total: 0
  }))

  if (!kostId) {
    return monthlyData.slice(0, currentMonth)
  }

  const payments = await prisma.payment.findMany({
    where: {
      status: { in: ["LUNAS", "SEBAGIAN"] },
      tenant: { room: { kostId } },
      OR: [
        { refundStatus: null },
        { refundStatus: { notIn: ["REQUESTED", "APPROVED"] } },
      ],
    },
    select: { month: true, year: true, durationMonth: true, amount: true, paidAmount: true, status: true }
  })

  for (let m = 0; m < 12; m++) {
    const targetMonthIndex = (currentYear * 12) + m
    let monthlySum = 0

    for (const p of payments) {
      const duration = p.durationMonth && p.durationMonth > 0 ? p.durationMonth : 1
      const startIndex = (p.year * 12) + (p.month - 1)
      const endIndex = startIndex + duration

      if (targetMonthIndex >= startIndex && targetMonthIndex < endIndex) {
        const effectiveAmount = p.status === "LUNAS" ? p.amount : (p.paidAmount || 0)
        if (effectiveAmount > 0) {
          monthlySum += (effectiveAmount / duration)
        }
      }
    }

    monthlyData[m].total = Math.round(monthlySum)
  }

  return monthlyData.slice(0, currentMonth)
}
