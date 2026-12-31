import { SUPPLIER } from '../shared/gst'

export type SupplyType = 'intra-state' | 'inter-state'

export interface InvoiceTotals {
  unitPrice: number
  quantity: number
  gstRate: number
  supplyType: SupplyType
  taxableValue: number
  cgst: number
  sgst: number
  igst: number
  totalTax: number
  total: number
}

/**
 * All money is in integer paise so totals never pick up floating-point drift.
 * Intra-state supplies split the rate equally into CGST + SGST; each half is
 * rounded on its own, matching how the two lines are printed on the invoice.
 */
export function calculateInvoice(input: {
  unitPricePaise: number
  quantity: number
  gstRatePercent: number
  placeOfSupplyCode: string
}): InvoiceTotals {
  const { unitPricePaise, quantity, gstRatePercent, placeOfSupplyCode } = input

  if (!Number.isInteger(unitPricePaise) || unitPricePaise < 0) {
    throw new Error('unitPricePaise must be a non-negative integer')
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('quantity must be a positive integer')
  }

  const taxableValue = unitPricePaise * quantity
  const supplyType: SupplyType =
    placeOfSupplyCode === SUPPLIER.stateCode ? 'intra-state' : 'inter-state'

  let cgst = 0
  let sgst = 0
  let igst = 0
  if (supplyType === 'intra-state') {
    cgst = Math.round((taxableValue * gstRatePercent) / 200)
    sgst = cgst
  } else {
    igst = Math.round((taxableValue * gstRatePercent) / 100)
  }

  const totalTax = cgst + sgst + igst
  return {
    unitPrice: unitPricePaise,
    quantity,
    gstRate: gstRatePercent,
    supplyType,
    taxableValue,
    cgst,
    sgst,
    igst,
    totalTax,
    total: taxableValue + totalTax,
  }
}

export function financialYear(isoDate: string) {
  const [year, month] = isoDate.split('-').map(Number)
  const start = month >= 4 ? year : year - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}
