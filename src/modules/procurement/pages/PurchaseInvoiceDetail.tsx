import { ArrowLeftOutlined, CheckCircleOutlined, StopOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Descriptions, Row, Skeleton, Space, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { getErrorMessage } from '@/api/client'
import { SUMMARY_PROPS } from '@/components/erp/detailSummary'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { PurchaseInvoiceItem } from '@/types/procurement'
import { PURCHASE_INVOICE_STATUS_BADGE, PURCHASE_INVOICE_STATUS_LABELS } from '../constants'
import {
  useCancelPurchaseInvoice,
  usePostPurchaseInvoice,
  usePurchaseInvoice,
} from '../hooks/usePurchaseInvoices'
import { formatDateTime } from '@/utils/date'

const money = (value: number) => `₹${value.toFixed(2)}`

const ITEM_COLUMNS: TableColumnsType<PurchaseInvoiceItem> = [
  {
    title: 'Item',
    key: 'item',
    render: (_, r) => (r.itemCode ? `${r.itemCode} — ${r.itemName}` : (r.itemName ?? r.itemId)),
  },
  { title: 'UOM', dataIndex: 'uomName', key: 'uomName', width: 90, render: v => v ?? '—' },
  { title: 'Qty', dataIndex: 'qty', key: 'qty', width: 100, align: 'right' },
  { title: 'Rate', dataIndex: 'rate', key: 'rate', width: 100, align: 'right', render: money },
  {
    title: 'GRN Rate',
    dataIndex: 'grnRate',
    key: 'grnRate',
    width: 120,
    align: 'right',
    render: v => (v != null ? money(v) : '—'),
  },
  { title: 'Disc %', dataIndex: 'discountPercent', key: 'discountPercent', width: 90 },
  { title: 'Tax %', dataIndex: 'taxPercent', key: 'taxPercent', width: 90 },
  {
    title: 'Tax Amt',
    dataIndex: 'taxAmount',
    key: 'taxAmount',
    width: 110,
    align: 'right',
    render: money,
  },
  {
    title: 'Line Total',
    dataIndex: 'lineTotal',
    key: 'lineTotal',
    width: 120,
    align: 'right',
    render: money,
  },
  { title: 'Remark', dataIndex: 'itemRemark', key: 'itemRemark', render: v => v || '—' },
]

export const PurchaseInvoiceDetail: FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const { canModify, canApprove } = usePagePermission()
  const { data: invoice, isLoading } = usePurchaseInvoice(id)
  const { mutateAsync: runPost, isPending: posting } = usePostPurchaseInvoice()
  const { mutateAsync: runCancel, isPending: cancelling } = useCancelPurchaseInvoice()

  if (!invoice) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/invoices')}>
          Back to Purchase Invoices
        </Button>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} style={{ marginTop: 24 }} />
        ) : (
          <p style={{ marginTop: 24 }}>Purchase invoice not found.</p>
        )}
      </div>
    )
  }

  const run = async (action: () => Promise<unknown>, successMessage: string) => {
    try {
      await action()
      message.success(successMessage)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handlePost = () =>
    modal.confirm({
      title: `Post ${invoice.invoiceNumber}?`,
      content: 'A posted invoice can no longer be edited or deleted — only cancelled.',
      okText: 'Post Invoice',
      onOk: () => run(() => runPost(invoice.id), 'Invoice posted'),
    })

  const handleCancel = () =>
    modal.confirm({
      title: `Cancel ${invoice.invoiceNumber}?`,
      content: 'This releases the billed quantity on its GRN lines so they can be billed again.',
      okText: 'Cancel Invoice',
      okButtonProps: { danger: true },
      onOk: () => run(() => runCancel(invoice.id), 'Invoice cancelled'),
    })

  return (
    <div>
      <PageHeader
        title={invoice.invoiceNumber}
        subtitle={PURCHASE_INVOICE_STATUS_LABELS[invoice.status]}
        breadcrumbs={[
          { label: 'Purchase' },
          { label: 'Purchase Invoice', href: '/purchase/invoices' },
          { label: invoice.invoiceNumber },
        ]}
        actions={
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/purchase/invoices')}>
              Back
            </Button>
            <PrintButton
              path={`/api/v1/purchase-invoices/${invoice.id}/pdf`}
              fileName={invoice.invoiceNumber}
            />
            {/* Posting an invoice is ERP-BE's `post` action, which its own
                action_overrides map onto `approve`. */}
            {canApprove && (
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                disabled={invoice.status !== 'DRAFT'}
                loading={posting}
                onClick={handlePost}
              >
                Post Invoice
              </Button>
            )}
            {canModify && (
              <Button
                danger
                icon={<StopOutlined />}
                disabled={invoice.status !== 'POSTED'}
                loading={cancelling}
                onClick={handleCancel}
              >
                Cancel Invoice
              </Button>
            )}
          </Space>
        }
      />

      <Row gutter={[12, 12]}>
        <Col span={24}>
          <Card>
            <Descriptions {...SUMMARY_PROPS}>
              <Descriptions.Item label="Status">
                <StatusBadge
                  status={PURCHASE_INVOICE_STATUS_BADGE[invoice.status]}
                  label={PURCHASE_INVOICE_STATUS_LABELS[invoice.status]}
                />
              </Descriptions.Item>
              <Descriptions.Item label="Invoice Date">
                {formatDateTime(invoice.invoiceDate)}
              </Descriptions.Item>
              <Descriptions.Item label="Supplier">
                {invoice.supplierName ?? invoice.supplierId}
              </Descriptions.Item>
              <Descriptions.Item label="Supplier Invoice No">
                {invoice.supplierInvoiceNo || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Supplier Invoice Date">
                {invoice.supplierInvoiceDate ? formatDateTime(invoice.supplierInvoiceDate) : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Taxable Amount">
                {money(invoice.taxableAmount)}
              </Descriptions.Item>
              <Descriptions.Item label="Tax Amount">{money(invoice.taxAmount)}</Descriptions.Item>
              <Descriptions.Item label="Net Amount">{money(invoice.netAmount)}</Descriptions.Item>
              <Descriptions.Item label="Remarks" span="filled">
                {invoice.remarks || '—'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col span={24}>
          <Card
            title={
              <Typography.Title level={5} style={{ margin: 0 }}>
                Items
              </Typography.Title>
            }
          >
            <DataTable<PurchaseInvoiceItem>
              columns={ITEM_COLUMNS}
              dataSource={invoice.items}
              rowKey="id"
              pagination={false}
              size="small"
              totalLabel="items"
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}
