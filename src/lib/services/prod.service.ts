// ==========================================
// PRODUCT SERVICE
// ==========================================
import { createClient } from '@/lib/supabase/server'
import { trySoftDeleteRpc } from '@/lib/services/soft-delete.helper'
import {
  ProdQueryInput,
  PriceHistoryQueryInput,
  CreateProductInput,
  UpdateProductInput,
  AddPriceInput,
  UpdatePriceInput,
  PriceHistoryKeyInput,
  GetEffectivePriceAsOfInput,
} from '@/lib/validations/prod.schema'

// getProducts() - fetch products with computed current price (latest non-future effective price)
export async function getProducts(
  rawQuery?: Partial<ProdQueryInput> & {
    prefix?: string
    sortBy?: 'prodcode' | 'description' | 'currentPrice' | 'effectiveDate'
    sortDir?: 'asc' | 'desc'
  }
) {
  const supabase = await createClient()
  const page = rawQuery?.page ?? 1
  const limit = rawQuery?.limit ?? 100
  const status = rawQuery?.status ?? 'All'
  const q = rawQuery?.q?.trim()
  const prefix = rawQuery?.prefix?.trim().toUpperCase()
  const sortBy = rawQuery?.sortBy ?? 'prodcode'
  const sortDir = rawQuery?.sortDir ?? 'asc'

  let query = supabase
    .from('product')
    .select('*', { count: 'exact' })

  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)
  if (prefix) query = query.ilike('prodcode', `${prefix}%`)
  if (q) {
    query = query.or(`prodcode.ilike.%${q}%,description.ilike.%${q}%,unit.ilike.%${q}%`)
  }

  const { data: products, error, count } = await query
  if (error) throw new Error(error.message)

  const list = products ?? []
  const today = new Date().toISOString().split('T')[0]

  // Attach latest effective price & date so we can sort by price/effdate
  const priceMap = new Map<string, { unitprice: number; effdate: string }>()
  if (list.length > 0) {
    const { data: prices } = await supabase
      .from('pricehist')
      .select('prodcode, effdate, unitprice')
      .in('prodcode', list.map((p) => p.prodcode))
      .eq('is_deleted', false)
      .lte('effdate', today)
      .order('effdate', { ascending: false })

    for (const row of prices ?? []) {
      if (!priceMap.has(row.prodcode)) {
        priceMap.set(row.prodcode, {
          unitprice: Number(row.unitprice),
          effdate: row.effdate,
        })
      }
    }
  }

  const enriched = list.map((p) => ({
    ...p,
    currentPrice: priceMap.get(p.prodcode)?.unitprice ?? null,
    effectiveDate: priceMap.get(p.prodcode)?.effdate ?? null,
    priceEffDate: priceMap.get(p.prodcode)?.effdate ?? null,
  }))

  // Apply sorting across DB & computed fields
  const dir = sortDir === 'asc' ? 1 : -1
  enriched.sort((a, b) => {
    if (sortBy === 'currentPrice') {
      return ((a.currentPrice ?? -1) - (b.currentPrice ?? -1)) * dir
    }
    if (sortBy === 'effectiveDate') {
      return (a.effectiveDate ?? '').localeCompare(b.effectiveDate ?? '') * dir
    }
    if (sortBy === 'description') {
      return (a.description ?? '').localeCompare(b.description ?? '') * dir
    }
    return a.prodcode.localeCompare(b.prodcode) * dir
  })

  const from = (page - 1) * limit
  return {
    products: enriched.slice(from, from + limit),
    total: count ?? 0,
    page,
    limit,
  }
}

// getProductByCode() - retrieve product details
export async function getProductByCode(prodCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('product')
    .select('*')
    .eq('prodcode', prodCode)
    .single()

  if (error) throw new Error(error.message)
  return data
}

// Generate next product code for a prefix: starts at 000, or increments from highest existing suffix
export async function getNextProductCodeForPrefix(prefix: string): Promise<string> {
  const supabase = await createClient()
  const cleanPrefix = prefix.trim().toUpperCase()

  const { data: existing, error } = await supabase
    .from('product')
    .select('prodcode')
    .ilike('prodcode', `${cleanPrefix}%`)

  if (error) throw new Error(error.message)

  let maxNum = -1
  let maxWidth = 3

  for (const row of existing ?? []) {
    const code = (row.prodcode ?? '').toUpperCase()
    if (!code.startsWith(cleanPrefix)) continue
    const suffix = code.slice(cleanPrefix.length)
    if (/^\d+$/.test(suffix)) {
      const parsed = parseInt(suffix, 10)
      if (parsed > maxNum) maxNum = parsed
      if (suffix.length > maxWidth) maxWidth = suffix.length
    }
  }

  const nextNum = maxNum < 0 ? 0 : maxNum + 1
  const allowedWidth = Math.min(maxWidth, Math.max(3, 6 - cleanPrefix.length))
  return `${cleanPrefix}${String(nextNum).padStart(allowedWidth, '0')}`
}

// createProduct() - insert new product record with status and stamp
export async function createProduct(input: CreateProductInput) {
  const supabase = await createClient()
  const description = input.description.trim()

  const { data: existing, error: dupError } = await supabase
    .from('product')
    .select('prodcode, is_deleted')
    .ilike('description', description)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate product: "${description}" already exists as ${existing.prodcode}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  const prodCode = await getNextProductCodeForPrefix(input.prefix)

  const { data, error } = await supabase
    .from('product')
    .insert({
      prodcode: prodCode,
      description,
      unit: input.unit,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)

  if (input.initPrice !== undefined) {
    const effDate = input.effDate || new Date().toISOString().split('T')[0]
    await addProductPrice({
      prodCode: data.prodcode,
      effDate,
      unitPrice: input.initPrice,
    })
  }

  return data
}

// updateProduct() - update description/unit and log stamp
export async function updateProduct(input: UpdateProductInput) {
  const supabase = await createClient()
  const description = input.description.trim()

  const { data: existing, error: dupError } = await supabase
    .from('product')
    .select('prodcode, is_deleted')
    .ilike('description', description)
    .neq('prodcode', input.prodCode)
    .limit(1)
    .maybeSingle()

  if (dupError) throw new Error(dupError.message)
  if (existing) {
    throw new Error(
      `Duplicate product: "${description}" already exists as ${existing.prodcode}${existing.is_deleted ? ' (Inactive)' : ''}.`
    )
  }

  const { data, error } = await supabase
    .from('product')
    .update({
      description,
      unit: input.unit,
    })
    .eq('prodcode', input.prodCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteProduct() - check active price child dependency before soft-deleting
export async function softDeleteProduct(prodCode: string) {
  const supabase = await createClient()

  // Check active price child dependency before soft-deleting
  const { count, error: depError } = await supabase
    .from('pricehist')
    .select('*', { count: 'exact', head: true })
    .eq('prodcode', prodCode)
    .eq('is_deleted', false)

  if (depError) throw new Error(depError.message)
  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot delete product ${prodCode}: it still has ${count} active price history record(s). Deactivate its price entries first.`
    )
  }

  const { error } = await supabase
    .from('product')
    .update({ is_deleted: true })
    .eq('prodcode', prodCode)

  if (error) throw new Error(error.message)
  return { prodcode: prodCode, is_deleted: true }
}

// restoreProduct() - restore inactive product record
export async function restoreProduct(prodCode: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('product')
    .update({ is_deleted: false })
    .eq('prodcode', prodCode)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// getPriceHistory() - list price entries for a given prodCode
export async function getPriceHistory(rawQuery?: Partial<PriceHistoryQueryInput>) {
  const supabase = await createClient()
  const prodCode = rawQuery?.prodCode?.trim()
  const status = rawQuery?.status ?? 'All'

  let query = supabase
    .from('pricehist')
    .select(
      `
      *,
      product:prodcode (prodcode, description, unit)
    `,
      { count: 'exact' }
    )
    .order('effdate', { ascending: false })
    .order('prodcode', { ascending: true })

  if (prodCode) query = query.eq('prodcode', prodCode)
  if (status === 'Active') query = query.eq('is_deleted', false)
  if (status === 'Inactive') query = query.eq('is_deleted', true)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)

  const today = new Date().toISOString().split('T')[0]
  const rows = data ?? []

  // Group by product to mark the current active rate for each product
  // For each product, the first active row with effdate <= today is the current active price
  const activeTagged = new Set<string>()
  const prices = rows.map((row) => {
    const isDeleted = Boolean(row.is_deleted)
    const isPastOrToday = row.effdate <= today
    const isFuture = row.effdate > today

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

  return {
    prices,
    total: count ?? 0,
  }
}

// getPriceAsOfDate() - calculate effective unit price for a specific product as of sale date
export async function getPriceAsOfDate(input: GetEffectivePriceAsOfInput) {
  const supabase = await createClient()

  // Invoke DB helper function get_price_as_of(p_prodcode, p_date) from 007_views_fn.sql
  const { data, error } = await supabase.rpc('get_price_as_of', {
    p_prodcode: input.prodCode,
    p_as_of_date: input.asOfDate,
  })

  if (error) throw new Error(error.message)
  return data !== null ? Number(data) : null
}



// addProductPrice() - RPC add_price wrapper (prevents backdated price conflicts with past sales)
export async function addProductPrice(input: AddPriceInput) {
  const supabase = await createClient()

  // Invoke add_price RPC from 008_rpc.sql (prevents backdated price conflicts with existing sales)
  const { error } = await supabase.rpc('add_price', {
    p_prodcode: input.prodCode,
    p_effdate: input.effDate,
    p_unitprice: input.unitPrice,
  })

  if (error) throw new Error(error.message)
  return { success: true }
}

// updateProductPrice() - update price entry with historical conflict checks
export async function updateProductPrice(input: UpdatePriceInput) {
  const supabase = await createClient()

  // Guard against altering a price already referenced by active sales on or after effDate
  const { count: saleCount, error: checkErr } = await supabase
    .from('salesdetail')
    .select('transno, sales!inner(salesdate, is_deleted)', { count: 'exact', head: true })
    .eq('prodcode', input.prodCode)
    .eq('is_deleted', false)
    .eq('sales.is_deleted', false)
    .gte('sales.salesdate', input.effDate)

  if (checkErr) throw new Error(checkErr.message)
  if ((saleCount ?? 0) > 0) {
    throw new Error(
      `Cannot modify price effective ${input.effDate}: ${saleCount} active sale line(s) exist on or after this date.`
    )
  }

  const { data, error } = await supabase
    .from('pricehist')
    .update({ unitprice: input.unitPrice })
    .eq('prodcode', input.prodCode)
    .eq('effdate', input.effDate)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

// softDeleteProductPrice() - soft-delete price history row via soft_delete_record RPC
export async function softDeleteProductPrice(key: PriceHistoryKeyInput) {
  const supabase = await createClient()

  const { handled } = await trySoftDeleteRpc(supabase, {
    p_entity: 'pricehist',
    p_key1: key.effDate,
    p_key2: key.prodCode,
  })

  if (!handled) {
    const { error } = await supabase
      .from('pricehist')
      .update({ is_deleted: true })
      .eq('prodcode', key.prodCode)
      .eq('effdate', key.effDate)

    if (error) throw new Error(error.message)
  }

  return { ...key, is_deleted: true }
}

// restoreProductPrice() - restore price history row
export async function restoreProductPrice(key: PriceHistoryKeyInput) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('pricehist')
    .update({ is_deleted: false })
    .eq('prodcode', key.prodCode)
    .eq('effdate', key.effDate)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}
