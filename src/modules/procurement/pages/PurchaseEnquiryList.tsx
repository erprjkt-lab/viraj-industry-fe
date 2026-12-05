import {
  DiffOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  LinkOutlined,
  PlusOutlined,
  ShoppingCartOutlined,
} from '@ant-design/icons'
import { App, Badge, Button, Card, Input, Segmented, Select, Space } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useModulePermission } from '@/store/permissionStore'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui/TableActionBar'
import type { PurchaseEnquiryItemRow, PurchaseEnquiryStatus } from '@/types/procurement'
import { PurchaseEnquiryFormDrawer } from '../components/PurchaseEnquiryFormDrawer'
import { QuotationComparisonDrawer } from '../components/QuotationComparisonDrawer'
import { SupplierQuotationFormDrawer } from '../components/SupplierQuotationFormDrawer'
import { ENQUIRY_STATUS_BADGE, ENQUIRY_STATUS_GROUPS, ENQUIRY_STATUS_LABELS } from '../constants'
import {
  usePurchaseEnquiryItemCounts,
  usePurchaseEnquiryItems,
} from '../hooks/usePurchaseEnquiries'
import { useCreatePurchaseOrderFromEnquiry } from '../hooks/usePurchaseOrders'
import { useProcurementFilters, useProcurementStore } from '../store/procurementStore'
import { getErrorMessage } from '@/api/client'
import { formatDateTime } from '@/utils/date'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'

const ENQUIRY_STATUSES = Object.keys(ENQUIRY_STATUS_LABELS) as PurchaseEnquiryStatus[]

const ALL = 'all'
const GROUP_BADGE_COLOR: Record<string, string> = {
  [ALL]: '#0289C3',
  pending: '#fa8c16',
  completed: '#52c41a',
  cancelled: '#bfbfbf',
}

// Same LOCKED_STATUSES as ERP-BE's PurchaseEnquiryService::updateEnquiry — don't
// show a dead Edit button on a row that will just bounce off the drawer's own lock check.
const LOCKED_STATUSES: PurchaseEnquiryStatus[] = [
  'SUPPLIER_SELECTED',
  'PO_CREATED',
  'CLOSED',
  'CANCELLED',
]

interface RowActions {
  onView: (record: PurchaseEnquiryItemRow) => void
  onEdit: (record: PurchaseEnquiryItemRow) => void
  onCompare: (record: PurchaseEnquiryItemRow) => void
  onCreatePO: (record: PurchaseEnquiryItemRow) => void
  onViewPO: (record: PurchaseEnquiryItemRow) => void
  onRecordQuotation: (record: PurchaseEnquiryItemRow) => void
  /** Recording a quotation edits the enquiry; creating a PO writes a new order,
   *  so that one answers to the purchase-orders module instead. */
  can: { modify: boolean; createPO: boolean }
}

const getEnquiryActions = (record: PurchaseEnquiryItemRow, a: RowActions): TableActionItem[] => {
  const canCompare = record.status !== 'SENT'
  const canRecordQuotation = !LOCKED_STATUSES.includes(record.status)

  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View Details',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
  ]

  if (!LOCKED_STATUSES.includes(record.status)) {
    actions.push({
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !a.can.modify,
      onClick: () => a.onEdit(record),
    })
  }

  if (canRecordQuotation) {
    actions.push({
      key: 'supplier-quotation',
      label: 'Supplier Quotation',
      icon: <FileTextOutlined />,
      variant: 'primary',
      hidden: !a.can.modify,
      onClick: () => a.onRecordQuotation(record),
    })
  }

  if (canCompare) {
    actions.push({
      key: 'compare',
      label: 'Compare Quotations',
      icon: <DiffOutlined />,
      variant: 'accent',
      onClick: () => a.onCompare(record),
    })
  }

  if (record.status === 'SUPPLIER_SELECTED') {
    actions.push({
      key: 'create-po',
      label: 'Create Purchase Order',
      icon: <ShoppingCartOutlined />,
      variant: 'success',
      hidden: !a.can.createPO,
      onClick: () => a.onCreatePO(record),
    })
  }

  if (record.status === 'PO_CREATED') {
    actions.push({
      key: 'view-po',
      label: 'View Purchase Order',
      icon: <LinkOutlined />,
      variant: 'accent',
      onClick: () => a.onViewPO(record),
    })
  }

  return actions
}

const getColumns = (): TableColumnsType<PurchaseEnquiryItemRow> => [
  {
    title: 'P.E. No / Date',
    key: 'peNumber',
    width: 140,
    render: (_, record) => (
      <div>
        <div style={{ fontWeight: 600 }}>{record.enquiryNumber}</div>
        <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>
          {formatDateTime(record.enquiryDate)}
        </div>
      </div>
    ),
  },
  { title: 'Due Date', dataIndex: 'enquiryDueDate', key: 'enquiryDueDate', render: formatDateTime },
  { title: 'Item Code', dataIndex: 'itemCode', key: 'itemCode', render: v => v ?? '—' },
  { title: 'Item Name', dataIndex: 'itemName', key: 'itemName', render: v => v ?? '—' },
  {
    title: 'Required Qty',
    dataIndex: 'requiredQty',
    key: 'requiredQty',
    align: 'right' as const,
    width: 110,
  },
  { title: 'UOM', dataIndex: 'uomName', key: 'uomName', width: 80, render: v => v ?? '—' },
  {
    title: 'Required Date',
    dataIndex: 'requiredDate',
    key: 'requiredDate',
    render: formatDateTime,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: status => (
      <StatusBadge
        status={ENQUIRY_STATUS_BADGE[status as PurchaseEnquiryStatus]}
        label={ENQUIRY_STATUS_LABELS[status as PurchaseEnquiryStatus]}
      />
    ),
  },
]

export const PurchaseEnquiryList: FC = () => {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const { canWrite, canModify } = usePagePermission()
  const { canWrite: canWriteOrders } = useModulePermission('purchase-orders')
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const [quotationEnquiryId, setQuotationEnquiryId] = useState<string>()
  const [compareEnquiryId, setCompareEnquiryId] = useState<string>()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const filters = useProcurementFilters('enquiry')
  // Status (or a quick-filter group's statuses), date window, search (enquiry
  // no., item, supplier) and the group counts all run on ERP-BE.
  const [dates, setDates] = useState<DateRangeParams>({})
  const search = useDebouncedValue(filters.search.trim(), 300)
  const activeGroup = ENQUIRY_STATUS_GROUPS.find(g => g.value === filters.group)
  const {
    data: items,
    meta,
    isLoading,
    isFetching,
  } = usePurchaseEnquiryItems({
    page,
    perPage: pageSize,
    status: activeGroup ? activeGroup.statuses.join(',') : filters.status,
    search: search || undefined,
    ...dates,
  })
  const counts = usePurchaseEnquiryItemCounts({ search: search || undefined, ...dates })
  const { mutateAsync: createPO } = useCreatePurchaseOrderFromEnquiry()
  const setFilter = useProcurementStore(s => s.setFilter)
  const resetFilters = useProcurementStore(s => s.resetFilter)

  const handleCreatePO = async (record: PurchaseEnquiryItemRow) => {
    try {
      const po = await createPO({ enquiryId: record.purchaseEnquiryId })
      message.success('Purchase order created')
      navigate(`/purchase/orders/${po.id}`)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const rowActions: RowActions = {
    onView: record => navigate(`/purchase/enquiries/${record.purchaseEnquiryId}`),
    onEdit: record => setDrawerState({ mode: 'edit', id: record.purchaseEnquiryId }),
    onCompare: record => setCompareEnquiryId(record.purchaseEnquiryId),
    onCreatePO: handleCreatePO,
    onViewPO: record => {
      if (record.purchaseOrderId) navigate(`/purchase/orders/${record.purchaseOrderId}`)
      else message.error('No purchase order found for this enquiry')
    },
    onRecordQuotation: record => setQuotationEnquiryId(record.purchaseEnquiryId),
    can: { modify: canModify, createPO: canWriteOrders },
  }

  const columns = getColumns()

  const quickFilterOptions = [
    { value: ALL, label: 'All', count: counts.all ?? 0 },
    ...ENQUIRY_STATUS_GROUPS.map(g => ({
      value: g.value,
      label: g.label,
      count: g.statuses.reduce((sum, status) => sum + (counts[status.toLowerCase()] ?? 0), 0),
    })),
  ].map(o => ({
    value: o.value,
    label: (
      <Space size={6}>
        {o.label}
        <Badge count={o.count} showZero overflowCount={999} color={GROUP_BADGE_COLOR[o.value]} />
      </Space>
    ),
  }))
  const statusOptions = ENQUIRY_STATUSES.map(value => ({
    value,
    label: ENQUIRY_STATUS_LABELS[value],
  }))

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Purchase Enquiries"
        subtitle={`${meta?.total ?? 0} enquiry items`}
        breadcrumbs={[{ label: 'Purchase', href: '/purchase' }, { label: 'Enquiries' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawerState({ mode: 'add' })}
            >
              New Enquiry
            </Button>
          ) : undefined
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Input.Search
            placeholder="Search enquiry #, item or supplier..."
            value={filters.search}
            onChange={e => {
              setFilter('enquiry', 'search', e.target.value)
              setPage(1)
            }}
            allowClear
            style={{ flex: '1 1 200px', maxWidth: 280 }}
          />
          <div style={{ width: 260 }}>
            <DateRangeFilter
              value={dates}
              onChange={value => {
                setDates(value)
                setPage(1)
              }}
            />
          </div>
          {/* Quick filter and status dropdown are alternatives — picking one clears the other. */}
          <Segmented
            value={activeGroup?.value ?? (filters.status ? '' : ALL)}
            onChange={v => {
              setFilter('enquiry', 'group', v === ALL ? null : (v as string))
              setFilter('enquiry', 'status', null)
              setPage(1)
            }}
            options={quickFilterOptions}
          />
          <Select
            placeholder="All statuses"
            value={filters.status}
            onChange={v => {
              setFilter('enquiry', 'status', v ?? null)
              setFilter('enquiry', 'group', null)
              setPage(1)
            }}
            allowClear
            style={{ width: 170 }}
            options={statusOptions}
          />
          {/* Always rendered (just hidden) so toggling it never reflows the row. */}
          <Button
            type="link"
            onClick={() => {
              resetFilters('enquiry')
              setPage(1)
            }}
            style={{
              padding: 0,
              visibility: activeGroup || filters.status || filters.search ? 'visible' : 'hidden',
            }}
          >
            Clear filters
          </Button>
        </div>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<PurchaseEnquiryItemRow>
          columns={columns}
          dataSource={items}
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
          totalLabel="enquiry items"
          fillHeight
          rowActions={record => getEnquiryActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/purchase/enquiries/${record.purchaseEnquiryId}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <PurchaseEnquiryFormDrawer
        open={!!drawerState}
        enquiryId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />

      <SupplierQuotationFormDrawer
        open={!!quotationEnquiryId}
        enquiryId={quotationEnquiryId}
        onClose={() => setQuotationEnquiryId(undefined)}
      />

      <QuotationComparisonDrawer
        open={!!compareEnquiryId}
        enquiryId={compareEnquiryId}
        onClose={() => setCompareEnquiryId(undefined)}
      />
    </div>
  )
}
