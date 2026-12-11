import { Link } from '@tanstack/react-router'
import { Badge } from '../../components/ui/Badge'
import { RelativeTime } from '../../components/ui/misc'
import { formatNumber } from '../../lib/format'
import type { LiveShownProduct } from '../../lib/types'
import { formatPrice, productState } from '../shop/shop-labels'

// Live shopping (docs/features/shop.md): every product the host showed, and how many wanted each.
export function LiveProducts({ products }: { products: LiveShownProduct[] }) {
  return (
    <ul className="divide-y divide-zinc-200">
      {products.map((product) => {
        const state = productState(product)
        return (
          <li key={product.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            {product.coverUrl ? (
              <img src={product.coverUrl} alt="" className="size-10 shrink-0 rounded-md object-cover" loading="lazy" />
            ) : (
              <div className="size-10 shrink-0 rounded-md bg-zinc-100" />
            )}
            <div className="min-w-0 flex-1">
              <Link
                to="/shop/products"
                search={{ product: product.id, state: 'ALL' }}
                className="block truncate text-sm font-medium text-zinc-900 hover:underline"
              >
                {product.title}
              </Link>
              <p className="text-xs text-zinc-500">
                {formatPrice(product.priceMinor, product.currency)} · first shown <RelativeTime value={product.firstShownAt} />
                {product.lastShownAt !== product.firstShownAt && (
                  <>
                    , last <RelativeTime value={product.lastShownAt} />
                  </>
                )}
              </p>
            </div>
            <span className="flex items-center gap-2 text-xs text-zinc-500">
              {formatNumber(product.wantCount)} wanted
              {product.showing && (
                <Badge tone="success" dot>
                  Showing now
                </Badge>
              )}
              <Badge tone={state.tone}>{state.label}</Badge>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
