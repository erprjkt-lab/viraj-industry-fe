import { PrinterOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import type { ButtonProps } from 'antd'
import type { FC } from 'react'
import { usePdfDownload, type PrintTarget } from '@/hooks/usePdfDownload'

export interface PrintButtonProps
  extends Omit<PrintTarget, 'key'>, Omit<ButtonProps, 'onClick' | 'loading' | 'icon'> {
  /** What spins while this button prints. It is `printKey`, not `key`, because
   *  React takes `key` for itself and a button would never receive it. Needed
   *  only where several buttons share a path and differ by `query` — a
   *  per-supplier RFQ, say; elsewhere the path already identifies the one
   *  document on the page. */
  printKey?: string
}

/**
 * Prints an ERP-BE document or label. The PDF is saved rather than opened in a
 * tab: the file arrives as a blob behind an Authorization header, and a blob
 * URL opened from an async handler is what popup blockers stop. The browser's
 * own viewer is one click from printing it.
 */
export const PrintButton: FC<PrintButtonProps> = ({
  path,
  fileName,
  query,
  label = 'Print',
  printKey,
  ...buttonProps
}) => {
  const { print, isPrinting } = usePdfDownload()
  const target = { path, fileName, query, key: printKey }

  return (
    <Button
      icon={<PrinterOutlined />}
      loading={isPrinting(target)}
      onClick={() => print(target)}
      {...buttonProps}
    >
      {label}
    </Button>
  )
}
