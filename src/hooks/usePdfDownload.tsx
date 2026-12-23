import { PrinterOutlined } from '@ant-design/icons'
import { App } from 'antd'
import { useState } from 'react'
import { downloadPdf, getErrorMessage, printPdf } from '@/api/client'
import type { TableActionItem } from '@/components/ui/TableActionBar'

export type PdfQuery = Record<string, string | number | boolean | undefined>

export interface PrintTarget {
  /** ERP-BE PDF endpoint, e.g. `/api/v1/purchase-orders/12/pdf`. */
  path: string
  /** Saved as `<fileName>.pdf` — use the document number the user recognises. */
  fileName: string
  query?: PdfQuery
  label?: string
  /** Identifies the row that is printing, so only its own button spins.
   *  Defaults to `path`, which is already unique per document. */
  key?: string
  /** Open the print dialog straight away instead of saving the PDF. */
  direct?: boolean
}

/**
 * Drives a Print action: fetches a PDF, reports a failure as a toast, and
 * tracks which one is in flight. `item()` returns the same thing shaped as a
 * table row action, for a list that prints a document per row.
 */
export function usePdfDownload() {
  const { message } = App.useApp()
  const [printingKey, setPrintingKey] = useState<string>()

  const print = async ({ path, fileName, query, key = path, direct }: PrintTarget) => {
    setPrintingKey(key)
    try {
      await (direct ? printPdf : downloadPdf)(path, fileName, query)
    } catch (error) {
      message.error(getErrorMessage(error))
    } finally {
      setPrintingKey(undefined)
    }
  }

  const isPrinting = (target: PrintTarget) => printingKey === (target.key ?? target.path)

  const item = (target: PrintTarget): TableActionItem => ({
    key: target.key ?? 'print',
    label: target.label ?? 'Print',
    icon: <PrinterOutlined />,
    variant: 'default',
    loading: isPrinting(target),
    onClick: () => print(target),
  })

  return { print, isPrinting, item }
}

export type PdfDownload = ReturnType<typeof usePdfDownload>
