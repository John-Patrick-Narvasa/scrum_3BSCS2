import { describe, it, expect } from 'vitest'

describe('Effective Price History Categorization Logic', () => {
  const today = '2026-01-15'

  function categorizePrices(
    rows: { prodcode: string; effdate: string; unitprice: number; is_deleted?: boolean }[],
    asOfToday: string
  ) {
    const activeTagged = new Set<string>()
    return rows.map((row) => {
      const isDeleted = Boolean(row.is_deleted)
      const isPastOrToday = row.effdate <= asOfToday
      const isFuture = row.effdate > asOfToday

      let isCurrentActive = false
      let isFutureScheduled = false
      let isHistorical = false

      if (!isDeleted) {
        if (isFuture) {
          isFutureScheduled = true
        } else if (isPastOrToday && !activeTagged.has(row.prodcode)) {
          isCurrentActive = true
          activeTagged.add(row.prodcode)
        } else {
          isHistorical = true
        }
      }

      return {
        ...row,
        isCurrentActive,
        isFutureScheduled,
        isHistorical,
      }
    })
  }

  it('correctly tags the 3 price history states for a mouse product', () => {
    // 3 price history periods:
    // Period 1: 2025-01-01 @ 100
    // Period 2: 2025-06-01 @ 150
    // Period 3 (current in 2026): 2026-01-01 @ 200
    // Future: 2026-06-01 @ 250
    const mockRows = [
      { prodcode: 'AM0001', effdate: '2026-06-01', unitprice: 250, is_deleted: false }, // Future
      { prodcode: 'AM0001', effdate: '2026-01-01', unitprice: 200, is_deleted: false }, // Current Active
      { prodcode: 'AM0001', effdate: '2025-06-01', unitprice: 150, is_deleted: false }, // Historical
      { prodcode: 'AM0001', effdate: '2025-01-01', unitprice: 100, is_deleted: false }, // Historical
      { prodcode: 'AM0001', effdate: '2024-01-01', unitprice: 80, is_deleted: true },   // Inactive
    ]

    const result = categorizePrices(mockRows, today)

    // Future scheduled
    expect(result[0].isFutureScheduled).toBe(true)
    expect(result[0].isCurrentActive).toBe(false)
    expect(result[0].isHistorical).toBe(false)

    // Current active (₱200)
    expect(result[1].isCurrentActive).toBe(true)
    expect(result[1].unitprice).toBe(200)
    expect(result[1].isFutureScheduled).toBe(false)
    expect(result[1].isHistorical).toBe(false)

    // Historical (₱150)
    expect(result[2].isHistorical).toBe(true)
    expect(result[2].unitprice).toBe(150)
    expect(result[2].isCurrentActive).toBe(false)

    // Historical (₱100)
    expect(result[3].isHistorical).toBe(true)
    expect(result[3].unitprice).toBe(100)
    expect(result[3].isCurrentActive).toBe(false)

    // Inactive/Void
    expect(result[4].isCurrentActive).toBe(false)
    expect(result[4].isHistorical).toBe(false)
    expect(result[4].is_deleted).toBe(true)
  })
})
