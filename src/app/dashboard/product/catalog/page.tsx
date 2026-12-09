import { getProducts } from '@/lib/services/prod.service'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'
import { prodQuerySchema } from '@/lib/validations/prod.schema'
import CatalogManager from './CatalogManager'

export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; page?: string; limit?: string }>
}

export default async function ProductCatalogPage({ searchParams }: PageProps) {
  const resolved = await searchParams
  const query = prodQuerySchema.parse({
    ...resolved,
    limit: resolved.limit ? Number(resolved.limit) : 100,
  })

  const [result, authContext] = await Promise.all([
    getProducts(query),
    getCurrentAuthUserContext(),
  ])

  return (
    <CatalogManager
      initialProducts={result.products}
      total={result.total}
      role={authContext?.profile?.role ?? 'user'}
      rights={authContext?.rights ?? []}
      initialQuery={query.q ?? ''}
      initialStatus={query.status}
    />
  )
}