import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileDoneOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Select } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useModulePermission } from '@/store/permissionStore'
import { getErrorMessage } from '@/api/client'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { usePdfDownload, type PdfDownload } from '@/hooks/usePdfDownload'
import type { SalesQuotation } from '@/types/sales'
import { SalesQuotationFormDrawer } from '../components/SalesQuotationFormDrawer'
import { QUOTATION_STATUS_BADGE, QUOTATION_STATUS_LABELS } from '../constants'
import { useCreateSalesOrderFromQuotation } from '../hooks/useSalesOrders'
import {
  useDeleteSalesQuotation,
  useSalesQuotationAction,
  useSalesQuotations,
} from '../hooks/useSalesQuotations'
import { useSalesStatusFilter, useSalesStore } from '../store/salesStore'
import { formatDateTime } from '@/utils/date'

const STATUS_OPTIONS = Object.entries(QUOTATION_STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}))

// Same lock condition as Detail's isLocked comment — backend blocks edits
// once a quotation is accepted, rejected or revised.
const LOCKED_STATUSES: SalesQuotation['status'][] = ['ACCEPTED', 'REJECTED', 'REVISED']

interface RowActions {
  onView: (record: SalesQuotation) => void
  onEdit: (record: SalesQuotation) => void
  onAccept: (record: SalesQuotation) => void
  onReject: (record: SalesQuotation) => void
  onRevise: (record: SalesQuotation) => void
  onDelete: (record: SalesQuotation) => void
  onCreateOrder: (record: SalesQuotation) => void
  pdf: PdfDownload
  can: { modify: boolean; delete: boolean; approve: boolean; createOrder: boolean }
}

const getColumns = (): TableColumnsType<SalesQuotation> => [
  { title: 'Quotation #', dataIndex: 'quotationNumber', key: 'quotationNumber', width: 140 },
  {
    title: 'Date',
    dataIndex: 'quotationDate',
    key: 'quotationDate',
    width: 120,
    render: formatDateTime,
  },
  { title: 'Customer', dataIndex: 'partyName', key: 'partyName', render: v => v ?? '—' },
  {
    title: 'Items',
    key: 'items',
    width: 250,
    render: (_, r) =>
      r.items.length > 0 ? r.items.map(i => i.itemName || i.itemId).join(', ') : '—',
  },
  {
    title: 'Source',
    key: 'source',
    width: 110,
    render: (_, r) => (r.salesEnquiryId ? 'From Enquiry' : 'Direct'),
  },
  {
    title: 'Valid Until',
    dataIndex: 'validUntil',
    key: 'validUntil',
    width: 120,
    render: v => v || '—',
  },
  {
    title: 'Net Amount',
    key: 'netAmount',
    width: 130,
    render: (_, r) => r.netAmount.toFixed(2),
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 120,
    render: status => (
      <StatusBadge
        status={QUOTATION_STATUS_BADGE[status as SalesQuotation['status']]}
        label={QUOTATION_STATUS_LABELS[status as SalesQuotation['status']]}
      />
    ),
  },
]

const getQuotationActions = (record: SalesQuotation, a: RowActions): TableActionItem[] => {
  const isSent = record.status === 'SENT'
  const isAccepted = record.status === 'ACCEPTED'
  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
    a.pdf.item({
      path: `/api/v1/sales-quotations/${record.id}/pdf`,
      fileName: record.quotationNumber,
      key: record.id,
    }),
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

  if (isSent) {
    actions.push(
      {
        key: 'accept',
        label: 'Accept',
        icon: <CheckOutlined />,
        variant: 'success',
        hidden: !a.can.approve,
        onClick: () => a.onAccept(record),
      },
      {
        key: 'reject',
        label: 'Reject',
        icon: <CloseOutlined />,
        variant: 'danger',
        danger: true,
        hidden: !a.can.approve,
        onClick: () => a.onReject(record),
      },
    )
  }

  // Revise is switched off for now by request; onRevise/handleAction stay wired
  // so it is a one-block restore when the flow is signed off.

  // ERP-BE moves a quotation to COMPLETE in the same transaction that raises its
  // sales order, so an accepted quotation never already has one.
  if (isAccepted) {
    actions.push({
      key: 'create-order',
      label: 'Create Sales Order',
      icon: <FileDoneOutlined />,
      variant: 'success',
      hidden: !a.can.createOrder,
      onClick: () => a.onCreateOrder(record),
    })
  }

  if (isSent) {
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

export const SalesQuotationList: FC = () => {
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete, canApprove } = usePagePermission()
  const { canWrite: canWriteOrders } = useModulePermission('sales-orders')
  const status = useSalesStatusFilter('quotation')
  const setStatus = useSalesStore(s => s.setStatus)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()

  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  // Document no. / customer search, matched on ERP-BE; a new term starts at page 1.
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [lastSearch, setLastSearch] = useState(search)
  if (lastSearch !== search) {
    setLastSearch(search)
    setPage(1)
  }
  const {
    data: quotations,
    meta,
    isLoading,
    isFetching,
  } = useSalesQuotations({ page, perPage: pageSize, status, search: search || undefined, ...dates })
  const { mutateAsync: runAction } = useSalesQuotationAction()
  const { mutateAsync: createOrder } = useCreateSalesOrderFromQuotation()
  const { mutateAsync: removeQuotation } = useDeleteSalesQuotation()

  // Status filtering happens server-side, so changing it has to send the
  // user back to page 1 — otherwise they can sit on a page number that
  // no longer exists in the filtered result set.
  const handleStatusChange = (value: string | null) => {
    setStatus('quotation', value ?? null)
    setPage(1)
  }

  const handleAction = async (
    record: SalesQuotation,
    actionName: 'accept' | 'revise',
    successMessage: string,
  ) => {
    try {
      const result = await runAction({ id: record.id, action: actionName })
      message.success(successMessage)
      // A revision is a brand-new quotation row — follow the user to it.
      if (actionName === 'revise' && result) navigate(`/sales/quotations/${result.id}`)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handleReject = (record: SalesQuotation) => {
    // Plain object, not a ref — this closure is handed to getColumns during
    // render, and the react-hooks/refs rule flags a ref read reachable from there.
    const reason = { value: '' }
    modal.confirm({
      title: 'Reject this quotation?',
      content: (
        <Input.TextArea
          rows={3}
          placeholder="Reason (optional)"
          onChange={e => {
            reason.value = e.target.value
          }}
        />
      ),
      okText: 'Reject',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await runAction({ id: record.id, action: 'reject', reason: reason.value || null })
          message.success('Quotation rejected')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const handleCreateOrder = async (record: SalesQuotation) => {
    try {
      const order = await createOrder({ quotationId: record.id, payload: {} })
      message.success(`Sales order ${order.orderNumber} created`)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const handleDelete = (record: SalesQuotation) => {
    modal.confirm({
      title: `Delete ${record.quotationNumber}?`,
      content: 'This permanently removes the quotation and its items.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await removeQuotation(record.id)
          message.success('Quotation deleted')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const columns = getColumns()

  const pdf = usePdfDownload()

  const rowActions: RowActions = {
    pdf,
    can: {
      modify: canModify,
      delete: canDelete,
      approve: canApprove,
      createOrder: canWriteOrders,
    },
    onView: record => navigate(`/sales/quotations/${record.id}`),
    onEdit: record => setDrawerState({ mode: 'edit', id: record.id }),
    onAccept: record => handleAction(record, 'accept', 'Quotation accepted'),
    onReject: handleReject,
    onRevise: record => handleAction(record, 'revise', 'Revision created'),
    onDelete: handleDelete,
    onCreateOrder: handleCreateOrder,
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Sales Quotations"
        subtitle={`${meta?.total ?? 0} quotations`}
        breadcrumbs={[{ label: 'Sales' }, { label: 'Quotation' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawerState({ mode: 'add' })}
            >
              New Quotation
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
              placeholder="Search by quotation no. or customer..."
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
        <DataTable<SalesQuotation>
          columns={columns}
          dataSource={quotations}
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
          totalLabel="quotations"
          fillHeight
          rowActions={record => getQuotationActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/sales/quotations/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <SalesQuotationFormDrawer
        open={!!drawerState}
        quotationId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />
    </div>
  )
}
