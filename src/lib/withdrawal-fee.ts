export interface WithdrawalFeeConfig {
  feePercent: number // Contoh: 0.5 berarti 0,5%
  maxFeeCap: number // Contoh: 25000 (0 = tanpa batas maksimal)
  minWithdrawalAmount: number
}

export const DEFAULT_WITHDRAWAL_FEE_CONFIG: WithdrawalFeeConfig = {
  feePercent: 0.5,
  maxFeeCap: 25_000,
  minWithdrawalAmount: 10_000,
}

export function calculateWithdrawalFee(
  grossAmount: number,
  config: WithdrawalFeeConfig
) {
  const cleanAmount = Math.max(0, Math.round(grossAmount || 0))
  const safePercent = Math.max(0, config.feePercent || 0)
  const rawFee = Math.round((cleanAmount * safePercent) / 100)
  const cappedFee =
    config.maxFeeCap > 0
      ? Math.min(rawFee, Math.round(config.maxFeeCap))
      : rawFee
  const feeAmount = Math.min(cleanAmount, Math.max(0, cappedFee))
  const netAmount = Math.max(0, cleanAmount - feeAmount)
  const isCapped = config.maxFeeCap > 0 && rawFee > config.maxFeeCap

  return {
    grossAmount: cleanAmount,
    feePercent: safePercent,
    maxFeeCap: config.maxFeeCap,
    feeAmount,
    netAmount,
    isCapped,
  }
}
