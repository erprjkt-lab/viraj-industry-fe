import { CheckOutlined, EditOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Select } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/api/client'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { usePdfDownload, type PdfDownload } from '@/hooks/usePdfDownload'
import type { PurchaseOrderItemRow } from '@/types/procurement'
import { PurchaseOrderFormDrawer } from '../components/PurchaseOrderFormDrawer'
import { PO_STATUS_BADGE, PO_STATUS_LABELS } from '../constants'
import { useApprovePurchaseOrder, usePurchaseOrderItems } from '../hooks/usePurchaseOrders'
import { useProcurementFilters, useProcurementStore } from '../store/procurementStore'
import { formatDateTime } from '@/utils/date'

const STATUS_OPTIONS = Object.entries(PO_STATUS_LABELS).map(([value, label]) => ({ value, label }))

const getColumns = (): TableColumnsType<PurchaseOrderItemRow> => [
  {
    title: 'P.O. No / Date',
    key: 'poNumber',
    width: 140,
    render: (_, record) => (
      <div>
        <div style={{ fontWeight: 600 }}>{record.poNumber}</div>
        <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>
          {formatDateTime(record.poDate)}
        </div>
      </div>
    ),
  },
  { title: 'Supplier', dataIndex: 'supplierName', key: 'supplierName', render: v => v ?? '—' },
  { title: 'Item Code', dataIndex: 'itemCode', key: 'itemCode', render: v => v ?? '—' },
  { title: 'Item Name', dataIndex: 'itemName', key: 'itemName', render: v => v ?? '—' },
  {
    title: 'Ordered',
    dataIndex: 'orderedQty',
    key: 'orderedQty',
    align: 'right' as const,
    width: 90,
  },
  {
    title: 'Received',
    dataIndex: 'receivedQty',
    key: 'receivedQty',
    align: 'right' as const,
    width: 90,
  },
  {
    title: 'Pending',
    dataIndex: 'pendingQty',
    key: 'pendingQty',
    align: 'right' as const,
    width: 90,
  },
  { title: 'UOM', dataIndex: 'uomName', key: 'uomName', width: 80, render: v => v ?? '—' },
  {
    title: 'Source',
    key: 'source',
    width: 100,
    render: (_, r) => (r.fromEnquiry ? 'From Enquiry' : 'Direct'),
  },
  {
    title: 'Line Total',
    dataIndex: 'lineTotal',
    key: 'lineTotal',
    align: 'right' as const,
    render: v => v.toFixed(2),
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: status => (
      <StatusBadge
        status={PO_STATUS_BADGE[status as PurchaseOrderItemRow['status']]}
        label={PO_STATUS_LABELS[status as PurchaseOrderItemRow['status']]}
      />
    ),
  },
]

const getOrderActions = (
  record: PurchaseOrderItemRow,
  a: {
    onView: (record: PurchaseOrderItemRow) => void
    onEdit: (record: PurchaseOrderItemRow) => void
    onApprove: (record: PurchaseOrderItemRow) => void
    pdf: PdfDownload
    can: { modify: boolean; approve: boolean }
  },
): TableActionItem[] => {
  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View PO',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
    a.pdf.item({
      path: `/api/v1/purchase-orders/${record.purchaseOrderId}/pdf`,
      fileName: record.poNumber,
      key: record.purchaseOrderId,
    }),
  ]

  if (record.status === 'PENDING_APPROVAL') {
    actions.push(
      {
        key: 'edit',
        label: 'Edit PO',
        icon: <EditOutlined />,
        variant: 'primary',
        hidden: !a.can.modify,
        onClick: () => a.onEdit(record),
      },
      {
        key: 'approve',
        label: 'Approve PO',
        icon: <CheckOutlined />,
        variant: 'success',
        hidden: !a.can.approve,
        onClick: () => a.onApprove(record),
      },
    )
  }

  return actions
}

export const PurchaseOrderList: FC = () => {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const { canWrite, canModify, canApprove } = usePagePermission()
  const { mutateAsync: approveOrder } = useApprovePurchaseOrder()
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const filters = useProcurementFilters('order')
  const setFilter = useProcurementStore(s => s.setFilter)
  const resetFilters = useProcurementStore(s => s.resetFilter)
  // Status and search (PO no., item code or name) both run on ERP-BE, so a match
  // on any page is found — not just one on the page in hand.
  const search = useDebouncedValue(filters.search.trim(), 300)
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const {
    data: items,
    meta,
    isLoading,
    isFetching,
  } = usePurchaseOrderItems({
    page,
    perPage: pageSize,
    status: filters.status,
    search: search || undefined,
    ...dates,
  })

  const handleApprove = async (record: PurchaseOrderItemRow) => {
    try {
      await approveOrder(record.purchaseOrderId)
      message.success('Purchase order approved')
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const columns = getColumns()

  const filtered = items

  const pdf = usePdfDownload()

  const rowActions = {
    onView: (record: PurchaseOrderItemRow) =>
      navigate(`/purchase/orders/${record.purchaseOrderId}`),
    onEdit: (record: PurchaseOrderItemRow) =>
      setDrawerState({ mode: 'edit', id: record.purchaseOrderId }),
    onApprove: handleApprove,
    pdf,
    can: { modify: canModify, approve: canApprove },
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Purchase Orders"
        subtitle={`${meta?.total ?? 0} purchase order items`}
        breadcrumbs={[{ label: 'Purchase', href: '/purchase' }, { label: 'Purchase Order' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawerState({ mode: 'add' })}
            >
              New Purchase Order
            </Button>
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
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by PO #, item code or name..."
              value={filters.search}
              onChange={e => setFilter('order', 'search', e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={8} md={6}>
            <Select
              placeholder="Status"
              value={filters.status}
              onChange={v => {
                setFilter('order', 'status', v ?? null)
                setPage(1)
              }}
              allowClear
              style={{ width: '100%' }}
              options={STATUS_OPTIONS}
            />
          </Col>
          <Col>
            <Button
              onClick={() => {
                resetFilters('order')
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<PurchaseOrderItemRow>
          columns={columns}
          dataSource={filtered}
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
          totalLabel="purchase order items"
          fillHeight
          rowActions={record => getOrderActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/purchase/orders/${record.purchaseOrderId}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <PurchaseOrderFormDrawer
        open={!!drawerState}
        orderId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />
    </div>
  )
}
