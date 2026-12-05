import type { FormInstance } from 'antd'
import { useSearchLookup } from '@/hooks/useSearchLookup'
import { useHsnCodes } from './useHsnCodes'

/** HSN is the tax master, so picking one on an item form fills its GST % —
 *  wire the returned handler to the form's `onValuesChange`, and spread
 *  `hsnSelect` onto the HSN field: the codes are searched (code, description)
 *  and widened with "Load more" on ERP-BE rather than loaded all at once.
 *  `enabled` false holds the HSN fetch until the form is actually on screen. */
export function useHsnGstAutofill(form: FormInstance, enabled = true) {
  const lookup = useSearchLookup()
  const {
    data: hsnCodes = [],
    meta,
    isLoading,
    isFetching,
  } = useHsnCodes(1, lookup.perPage, { search: lookup.search, enabled })
  const hsnCodeOptions = hsnCodes.map(h => ({ label: `${h.hsn} (${h.gstRate}%)`, value: h.hsn }))

  return {
    isLoading,
    hsnCodeOptions,
    hsnSelect: lookup.select(hsnCodeOptions, meta?.total, isFetching),
    onValuesChange: (changed: Record<string, unknown>) => {
      if (!('hsnCode' in changed)) return
      // The picked code is one of the rows on screen when it is picked.
      form.setFieldValue('gstPercent', hsnCodes.find(h => h.hsn === changed.hsnCode)?.gstRate)
    },
  }
}
