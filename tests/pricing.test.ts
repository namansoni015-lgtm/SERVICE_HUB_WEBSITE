import { describe, expect, it } from 'vitest'
import { calculateInvoice, financialYear } from '../server/pricing'
import { paiseToWords } from '../shared/amount-in-words'

describe('calculateInvoice', () => {
  it('splits 18% into CGST 9% + SGST 9% for a Karnataka customer (hand-checked example)', () => {
    // Deep Home Cleaning ₹2,499.00 × 2 = ₹4,998.00
    // CGST 9% = 4,998.00 × 0.09 = ₹449.82, SGST the same, total ₹5,897.64
    const totals = calculateInvoice({ unitPricePaise: 249900, quantity: 2, gstRatePercent: 18, placeOfSupplyCode: '29' })
    expect(totals).toEqual({
      unitPrice: 249900,
      quantity: 2,
      gstRate: 18,
      supplyType: 'intra-state',
      taxableValue: 499800,
      cgst: 44982,
      sgst: 44982,
      igst: 0,
      totalTax: 89964,
      total: 589764,
    })
  })

  it('charges IGST for a customer in another state', () => {
    const totals = calculateInvoice({ unitPricePaise: 249900, quantity: 2, gstRatePercent: 18, placeOfSupplyCode: '27' })
    expect(totals.supplyType).toBe('inter-state')
    expect(totals.cgst + totals.sgst).toBe(0)
    expect(totals.igst).toBe(89964)
    expect(totals.total).toBe(589764)
  })

  it('handles a 5% rate with fractional halves', () => {
    // ₹1,150.00 × 2.5% = ₹28.75 per half
    const totals = calculateInvoice({ unitPricePaise: 115000, quantity: 1, gstRatePercent: 5, placeOfSupplyCode: '29' })
    expect(totals.cgst).toBe(2875)
    expect(totals.sgst).toBe(2875)
    expect(totals.total).toBe(120750)
  })

  it('rounds each half to the nearest paisa', () => {
    // ₹3.49 × 9% = 31.41 paise → 31 paise per half
    const totals = calculateInvoice({ unitPricePaise: 349, quantity: 1, gstRatePercent: 18, placeOfSupplyCode: '29' })
    expect(totals.cgst).toBe(31)
    expect(totals.total).toBe(349 + 62)
  })

  it('rejects non-integer or non-positive input', () => {
    expect(() => calculateInvoice({ unitPricePaise: 10.5, quantity: 1, gstRatePercent: 18, placeOfSupplyCode: '29' })).toThrow()
    expect(() => calculateInvoice({ unitPricePaise: 100, quantity: 0, gstRatePercent: 18, placeOfSupplyCode: '29' })).toThrow()
  })
})

describe('financialYear', () => {
  it('starts the Indian financial year in April', () => {
    expect(financialYear('2026-03-31')).toBe('2025-26')
    expect(financialYear('2026-04-01')).toBe('2026-27')
  })
})

describe('paiseToWords', () => {
  it('uses Indian numbering', () => {
    expect(paiseToWords(589764)).toBe('Rupees Five Thousand Eight Hundred Ninety Seven and Sixty Four Paise Only')
    expect(paiseToWords(12345600)).toBe('Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six Only')
    expect(paiseToWords(1_00_00_000_00)).toBe('Rupees One Crore Only')
  })
})
