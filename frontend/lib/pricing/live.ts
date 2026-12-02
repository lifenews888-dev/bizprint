/**
 * Сайтын өгөгдлийн давхарга (сервер ба хөтөч хоёуланд ижил дарааллаар):
 *   1) багцалсан catalog.json  2) админы каталог (patch)  3) Prinity-ийн нэр/тайлбар/зураг/нуух
 */
import { applyCatalogPatch, type CatalogPatch } from './index'
import { applyOverrides, rebuildTaxonomy, type ProductOverride } from './taxonomy'

export type SiteData = { patch: CatalogPatch | null; overrides: ProductOverride[] }

export function applySiteData(d: SiteData | null | undefined) {
  if (applyCatalogPatch(d?.patch ?? null)) rebuildTaxonomy()
  applyOverrides(d?.overrides ?? [])
}
