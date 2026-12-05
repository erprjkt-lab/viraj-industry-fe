import {
  CheckCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Dropdown, Input, Row, Select, Space } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { getErrorMessage } from '@/api/client'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { usePdfDownload, type PdfDownload } from '@/hooks/usePdfDownload'
import type { PurchaseInvoice, PurchaseInvoiceStatus } from '@/types/procurement'
import { PurchaseInvoiceDirectFormDrawer } from '../components/PurchaseInvoiceDirectFormDrawer'
import { PurchaseInvoiceFromGrnDrawer } from '../components/PurchaseInvoiceFromGrnDrawer'
import { PURCHASE_INVOICE_STATUS_BADGE, PURCHASE_INVOICE_STATUS_LABELS } from '../constants'
import {
  useCancelPurchaseInvoice,
  useDeletePurchaseInvoice,
  usePostPurchaseInvoice,
  usePurchaseInvoices,
} from '../hooks/usePurchaseInvoices'
import { formatDateTime } from '@/utils/date'

const STATUS_OPTIONS = Object.entries(PURCHASE_INVOICE_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}))

interface RowActions {
  onView: (record: PurchaseInvoice) => void
  pdf: PdfDownload
  onPost: (record: PurchaseInvoice) => void
  onCancel: (record: PurchaseInvoice) => void
  onDelete: (record: PurchaseInvoice) => void
  busyId: string | undefined
  can: { modify: boolean; delete: boolean; approve: boolean }
}

const money = (value: number) => `₹${value.toFixed(2)}`

const getColumns = (): TableColumnsType<PurchaseInvoice> => [
  { title: 'Invoice #', dataIndex: 'invoiceNumber', key: 'invoiceNumber', width: 160 },
  {
    title: 'Date',
    dataIndex: 'invoiceDate',
    key: 'invoiceDate',
    width: 120,
    render: formatDateTime,
  },
  { title: 'Supplier', dataIndex: 'supplierName', key: 'supplierName', render: v => v ?? '—' },
  {
    title: 'Supplier Inv No',
    dataIndex: 'supplierInvoiceNo',
    key: 'supplierInvoiceNo',
    width: 150,
    render: v => v ?? '—',
  },
  {
    title: 'Taxable',
    dataIndex: 'taxableAmount',
    key: 'taxableAmount',
    width: 120,
    align: 'right',
    render: money,
  },
  {
    title: 'Tax',
    dataIndex: 'taxAmount',
    key: 'taxAmount',
    width: 110,
    align: 'right',
    render: money,
  },
  {
    title: 'Net Amount',
    dataIndex: 'netAmount',
    key: 'netAmount',
    width: 130,
    align: 'right',
    render: money,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 120,
    render: status => (
      <StatusBadge
        status={PURCHASE_INVOICE_STATUS_BADGE[status as PurchaseInvoiceStatus]}
        label={PURCHASE_INVOICE_STATUS_LABELS[status as PurchaseInvoiceStatus]}
      />
    ),
  },
]

const getInvoiceActions = (record: PurchaseInvoice, a: RowActions): TableActionItem[] => {
  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
    a.pdf.item({
      path: `/api/v1/purchase-invoices/${record.id}/pdf`,
      fileName: record.invoiceNumber,
      key: record.id,
    }),
  ]

  // Backend: post only from DRAFT, cancel only from POSTED, delete only DRAFT.
  if (record.status === 'DRAFT') {
    actions.push(
      {
        key: 'post',
        label: 'Post Invoice',
        icon: <CheckCircleOutlined />,
        variant: 'success',
        loading: a.busyId === record.id,
        hidden: !a.can.approve,
        onClick: () => a.onPost(record),
      },
      {
        key: 'delete',
        label: 'Delete',
        icon: <DeleteOutlined />,
        variant: 'danger',
        danger: true,
        hidden: !a.can.delete,
        onClick: () => a.onDelete(record),
      },
    )
  }

  if (record.status === 'POSTED') {
    actions.push({
      key: 'cancel',
      label: 'Cancel Invoice',
      icon: <StopOutlined />,
      variant: 'danger',
      danger: true,
      loading: a.busyId === record.id,
      hidden: !a.can.modify,
      onClick: () => a.onCancel(record),
    })
  }

  return actions
}

export const PurchaseInvoiceList: FC = () => {
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete, canApprove } = usePagePermission()
  const [status, setStatus] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  // Searched on ERP-BE; a new term starts at page 1.
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const [drawer, setDrawer] = useState<'grn' | 'direct'>()
  const [busyId, setBusyId] = useState<string>()

  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const {
    data: invoices,
    meta,
    isLoading,
    isFetching,
  } = usePurchaseInvoices({
    page,
    perPage: pageSize,
    status,
    search: search || undefined,
    ...dates,
  })
  const { mutateAsync: runPost } = usePostPurchaseInvoice()
  const { mutateAsync: runCancel } = useCancelPurchaseInvoice()
  const { mutateAsync: runDelete } = useDeletePurchaseInvoice()

  const handleStatusChange = (value: string | null) => {
    setStatus(value ?? null)
    setPage(1)
  }

  const runBusy = async (id: string, action: () => Promise<unknown>, successMessage: string) => {
    setBusyId(id)
    try {
      await action()
      message.success(successMessage)
    } catch (error) {
      message.error(getErrorMessage(error))
    } finally {
      setBusyId(undefined)
    }
  }

  const pdf = usePdfDownload()

  const rowActions: RowActions = {
    can: { modify: canModify, delete: canDelete, approve: canApprove },
    onView: record => navigate(`/purchase/invoices/${record.id}`),
    pdf,
    onPost: record =>
      modal.confirm({
        title: `Post ${record.invoiceNumber}?`,
        content: 'A posted invoice can no longer be edited or deleted — only cancelled.',
        okText: 'Post Invoice',
        onOk: () => runBusy(record.id, () => runPost(record.id), 'Invoice posted'),
      }),
    onCancel: record =>
      modal.confirm({
        title: `Cancel ${record.invoiceNumber}?`,
        content: 'This releases the billed quantity on its GRN lines so they can be billed again.',
        okText: 'Cancel Invoice',
        okButtonProps: { danger: true },
        onOk: () => runBusy(record.id, () => runCancel(record.id), 'Invoice cancelled'),
      }),
    onDelete: record =>
      modal.confirm({
        title: `Delete ${record.invoiceNumber}?`,
        content: 'This action cannot be undone.',
        okText: 'Delete',
        okButtonProps: { danger: true },
        onOk: () => runBusy(record.id, () => runDelete(record.id), 'Invoice deleted'),
      }),
    busyId,
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Purchase Invoices"
        subtitle={`${meta?.total ?? 0} invoices`}
        breadcrumbs={[{ label: 'Purchase' }, { label: 'Purchase Invoice' }]}
        actions={
          canWrite ? (
            <Dropdown
              menu={{
                items: [
                  { key: 'grn', label: 'From GRN' },
                  { key: 'direct', label: 'Direct Invoice' },
                ],
                onClick: ({ key }) => setDrawer(key as 'grn' | 'direct'),
              }}
            >
              <Button type="primary" icon={<PlusOutlined />}>
                <Space>New Invoice</Space>
              </Button>
            </Dropdown>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter
              value={dates}
              onChange={value => {
                setDates(value)
                setPage(1)
              }}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              placeholder="Filter by status"
              value={status}
              onChange={handleStatusChange}
              allowClear
              style={{ width: '100%' }}
              options={STATUS_OPTIONS}
            />
          </Col>
          <Col xs={24} sm={12} md={7}>
            <Input.Search
              placeholder="Search by invoice no. or supplier..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              allowClear
            />
          </Col>
          {status && (
            <Col>
              <Button onClick={() => handleStatusChange(null)}>Clear filter</Button>
            </Col>
          )}
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<PurchaseInvoice>
          columns={getColumns()}
          dataSource={invoices}
          rowKey="id"
          loading={isLoading || isFetching}
          pagination={{
            current: page,
            pageSize,
            total: meta?.total ?? 0,
            onChange: (nextPage, nextPageSize) => {
              setPage(nextPage)
              setPageSize(nextPageSize)
            },
          }}
          totalLabel="invoices"
          fillHeight
          rowActions={record => getInvoiceActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/purchase/invoices/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <PurchaseInvoiceFromGrnDrawer open={drawer === 'grn'} onClose={() => setDrawer(undefined)} />
      <PurchaseInvoiceDirectFormDrawer
        open={drawer === 'direct'}
        onClose={() => setDrawer(undefined)}
      />
    </div>
  )
}
