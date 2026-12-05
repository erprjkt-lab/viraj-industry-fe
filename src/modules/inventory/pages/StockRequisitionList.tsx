import {
  CheckOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  DislikeOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  LockOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Select, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useModulePermission } from '@/store/permissionStore'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import type { StockRequisition } from '@/types/inventory'
import { RequisitionIssueDrawer } from '../components/RequisitionIssueDrawer'
import { StockRequisitionFormDrawer } from '../components/StockRequisitionFormDrawer'
import { STOCK_REQUISITION_STATUS_BADGE, STOCK_REQUISITION_STATUS_LABELS } from '../constants'
import {
  useApproveStockRequisition,
  useCancelStockRequisition,
  useCloseStockRequisition,
  useDeleteStockRequisition,
  useRejectStockRequisition,
  useStockRequisitions,
} from '../hooks/useStockRequisitions'
import { useInventoryFilters, useInventoryStore } from '../store/inventoryStore'
import { formatDateTime } from '@/utils/date'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'

const STATUS_OPTIONS = Object.entries(STOCK_REQUISITION_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}))

interface RowActions {
  onView: (record: StockRequisition) => void
  onEdit: (record: StockRequisition) => void
  onApprove: (record: StockRequisition) => void
  onReject: (record: StockRequisition) => void
  onClose: (record: StockRequisition) => void
  onIssue: (record: StockRequisition) => void
  onCancel: (record: StockRequisition) => void
  onDelete: (record: StockRequisition) => void
  /** Cancel/close count as modify and reject as approve (ERP-BE's own
   *  action_overrides for this module); issuing stock writes a stock issue. */
  can: {
    modify: boolean
    delete: boolean
    approve: boolean
    issue: boolean
  }
}

const getColumns = (): TableColumnsType<StockRequisition> => [
  { title: 'Requisition #', dataIndex: 'requisitionNumber', key: 'requisitionNumber', width: 150 },
  {
    title: 'Date',
    dataIndex: 'requisitionDate',
    key: 'requisitionDate',
    width: 110,
    render: formatDateTime,
  },
  {
    title: 'Department',
    dataIndex: 'departmentName',
    key: 'departmentName',
    width: 140,
    render: v => v ?? '—',
  },
  {
    title: 'Items',
    key: 'items',
    render: (_: unknown, record: StockRequisition) => {
      const names = record.items.map(i => i.itemName ?? i.itemCode ?? '—').filter(Boolean)
      if (names.length === 0) return '—'
      const preview = names.slice(0, 2).join(', ')
      const extra = names.length > 2 ? ` +${names.length - 2} more` : ''
      return (
        <Tooltip title={names.join(', ')} placement="topLeft">
          <span style={{ cursor: 'default' }}>
            {preview}
            {extra}
          </span>
        </Tooltip>
      )
    },
  },
  { title: 'Priority', dataIndex: 'priority', key: 'priority', width: 90 },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 140,
    render: status => (
      <StatusBadge
        status={STOCK_REQUISITION_STATUS_BADGE[status as StockRequisition['status']]}
        label={STOCK_REQUISITION_STATUS_LABELS[status as StockRequisition['status']]}
      />
    ),
  },
]

const getRequisitionActions = (record: StockRequisition, a: RowActions): TableActionItem[] => {
  const isPending = record.status === 'PENDING_APPROVAL'
  const isApproved = record.status === 'APPROVED'
  const isFinished =
    record.status === 'CLOSED' || record.status === 'CANCELLED' || record.status === 'REJECTED'

  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
  ]

  if (isPending) {
    actions.push(
      {
        key: 'edit',
        label: 'Edit',
        icon: <EditOutlined />,
        variant: 'primary',
        hidden: !a.can.modify,
        onClick: () => a.onEdit(record),
      },
      {
        key: 'approve',
        label: 'Approve',
        icon: <CheckOutlined />,
        variant: 'success',
        hidden: !a.can.approve,
        onClick: () => a.onApprove(record),
      },
      {
        key: 'reject',
        label: 'Reject',
        icon: <DislikeOutlined />,
        variant: 'danger',
        danger: true,
        hidden: !a.can.approve,
        onClick: () => a.onReject(record),
      },
    )
  }

  if (isApproved) {
    actions.push({
      key: 'issue',
      label: 'Issue Stock',
      icon: <InboxOutlined />,
      variant: 'primary',
      hidden: !a.can.issue,
      onClick: () => a.onIssue(record),
    })
    actions.push({
      key: 'close',
      label: 'Close Requisition',
      icon: <LockOutlined />,
      variant: 'accent',
      hidden: !a.can.modify,
      onClick: () => a.onClose(record),
    })
  }

  if (!isFinished) {
    actions.push({
      key: 'cancel',
      label: 'Cancel',
      icon: <CloseCircleOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !a.can.modify,
      onClick: () => a.onCancel(record),
    })
  }

  if (isPending) {
    actions.push({
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !a.can.delete,
      onClick: () => a.onDelete(record),
    })
  }

  return actions
}

export const StockRequisitionList: FC = () => {
  const navigate = useNavigate()
  const { modal, message } = App.useApp()
  const { canWrite, canModify, canDelete, canApprove } = usePagePermission()
  const { canWrite: canWriteIssues } = useModulePermission('stock-issues')
  const filters = useInventoryFilters('requisition')
  // Paged and status-filtered on ERP-BE. Its endpoint has no search yet, so the
  // search box still matches within the page in hand (hence the larger page).
  // Number / item-name search runs on ERP-BE across every page.
  const search = useDebouncedValue(filters.search.trim(), 300)
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${filters.status ?? ''}|${search}|${dateRangeKey(dates)}`,
  )
  const {
    data: requisitions,
    meta,
    isLoading,
  } = useStockRequisitions({
    page,
    perPage: pageSize,
    status: filters.status,
    search: search || undefined,
    ...dates,
  })
  const { mutateAsync: deleteRequisition } = useDeleteStockRequisition()
  const { mutateAsync: approve } = useApproveStockRequisition()
  const { mutateAsync: reject } = useRejectStockRequisition()
  const { mutateAsync: close } = useCloseStockRequisition()
  const { mutateAsync: cancel } = useCancelStockRequisition()
  const setFilter = useInventoryStore(s => s.setFilter)
  const resetFilters = useInventoryStore(s => s.resetFilter)

  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const [issueRequisitionId, setIssueRequisitionId] = useState<string>()

  const handleApprove = (record: StockRequisition) => {
    modal.confirm({
      title: 'Approve this requisition?',
      okText: 'Approve',
      onOk: async () => {
        try {
          await approve(record.id)
          message.success('Requisition approved')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleReject = (record: StockRequisition) => {
    const reason = { value: '' }
    modal.confirm({
      title: 'Reject this requisition?',
      content: (
        <Input.TextArea
          placeholder="Reason for rejection"
          rows={3}
          onChange={e => {
            reason.value = e.target.value
          }}
        />
      ),
      okText: 'Reject',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await reject({ id: record.id, remarks: reason.value || undefined })
          message.success('Requisition rejected')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleClose = (record: StockRequisition) => {
    modal.confirm({
      title: 'Close this requisition?',
      content: 'Any items with pending quantity will no longer be issuable.',
      okText: 'Close',
      onOk: async () => {
        try {
          await close(record.id)
          message.success('Requisition closed')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleCancel = (record: StockRequisition) => {
    const reason = { value: '' }
    modal.confirm({
      title: 'Cancel this requisition?',
      content: (
        <Input.TextArea
          placeholder="Reason (optional)"
          rows={3}
          onChange={e => {
            reason.value = e.target.value
          }}
        />
      ),
      okText: 'Cancel Requisition',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await cancel({ id: record.id, remarks: reason.value || undefined })
          message.success('Requisition cancelled')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleDelete = (record: StockRequisition) => {
    modal.confirm({
      title: 'Delete this requisition?',
      content: 'This action cannot be undone.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteRequisition(record.id)
          message.success('Stock requisition deleted')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const columns = getColumns()

  const rowActions: RowActions = {
    onView: record => navigate(`/inventory/requisitions/${record.id}`),
    onEdit: record => setDrawerState({ mode: 'edit', id: record.id }),
    onApprove: handleApprove,
    onReject: handleReject,
    onClose: handleClose,
    onIssue: record => setIssueRequisitionId(record.id),
    onCancel: handleCancel,
    onDelete: handleDelete,
    can: {
      modify: canModify,
      delete: canDelete,
      approve: canApprove,
      issue: canWriteIssues,
    },
  }

  const filtered = requisitions

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Stock Requisitions"
        subtitle={`${filtered.length} of ${meta?.total ?? requisitions.length} requisitions`}
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Stock Requisitions' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawerState({ mode: 'add' })}
            >
              New Requisition
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by requisition #..."
              value={filters.search}
              onChange={e => setFilter('requisition', 'search', e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} sm={8} md={6}>
            <Select
              placeholder="Status"
              value={filters.status}
              onChange={v => setFilter('requisition', 'status', v)}
              allowClear
              style={{ width: '100%' }}
              options={STATUS_OPTIONS}
            />
          </Col>
          <Col>
            <Button onClick={() => resetFilters('requisition')}>Clear filters</Button>
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<StockRequisition>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          loading={isLoading}
          totalLabel="requisitions"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={record => getRequisitionActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/inventory/requisitions/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <StockRequisitionFormDrawer
        open={!!drawerState}
        requisitionId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />

      <RequisitionIssueDrawer
        open={!!issueRequisitionId}
        requisitionId={issueRequisitionId}
        onClose={() => setIssueRequisitionId(undefined)}
      />
    </div>
  )
}
