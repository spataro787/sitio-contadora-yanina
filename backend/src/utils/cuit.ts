export function normalizeCuit(value: string) {
  return value.replace(/[\s-]/g, '')
}

export function isValidCuit(value: string) {
  const digits = normalizeCuit(value)
  if (!/^\d{11}$/.test(digits)) return false

  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = [...digits.slice(0, 10)].reduce(
    (total, digit, index) => total + Number(digit) * weights[index]!,
    0,
  )
  const remainder = 11 - (sum % 11)
  const checkDigit = remainder === 11 ? 0 : remainder === 10 ? 9 : remainder
  return Number(digits[10]) === checkDigit
}
