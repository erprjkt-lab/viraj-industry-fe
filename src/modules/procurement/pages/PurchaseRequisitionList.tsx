import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileSearchOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Tabs } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui/TableActionBar'
import { usePdfDownload, type PdfDownload } from '@/hooks/usePdfDownload'
import { useModulePermission } from '@/store/permissionStore'
import type { PurchaseRequisition } from '@/types/procurement'
import { PurchaseEnquiryFormDrawer } from '../components/PurchaseEnquiryFormDrawer'
import { PurchaseRequisitionFormDrawer } from '../components/PurchaseRequisitionFormDrawer'
import { REQUISITION_STATUS_BADGE, REQUISITION_STATUS_LABELS } from '../constants'
import type { RequisitionDisplayStatus } from '../constants'
import {
  requisitionDisplayStatus,
  usePurchaseRequisitionCounts,
  useApproveRequisition,
  useDeletePurchaseRequisition,
  usePurchaseRequisitions,
  useRejectRequisition,
} from '../hooks/usePurchaseRequisitions'
import { useProcurementFilters, useProcurementStore } from '../store/procurementStore'
import { getErrorMessage } from '@/api/client'
import { formatDateTime } from '@/utils/date'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'

const STATUS_TABS = Object.keys(REQUISITION_STATUS_LABELS) as RequisitionDisplayStatus[]

interface RowActions {
  onView: (record: PurchaseRequisition) => void
  onEdit: (record: PurchaseRequisition) => void
  onDelete: (record: PurchaseRequisition) => void
  onApprove: (record: PurchaseRequisition) => void
  onReject: (record: PurchaseRequisition) => void
  onCreateEnquiry: (record: PurchaseRequisition) => void
  pdf: PdfDownload
  /** What the signed-in user may do here; drives which row actions render. */
  can: {
    modify: boolean
    delete: boolean
    approve: boolean
    createEnquiry: boolean
  }
}

const getRequisitionActions = (record: PurchaseRequisition, a: RowActions): TableActionItem[] => {
  const status = requisitionDisplayStatus(record)
  const actions: TableActionItem[] = [
    {
      key: 'view',
      label: 'View Details',
      icon: <EyeOutlined />,
      variant: 'default',
      onClick: () => a.onView(record),
    },
    a.pdf.item({
      path: `/api/v1/purchase-requisitions/${record.id}/pdf`,
      fileName: record.requisitionNumber,
      key: record.id,
    }),
  ]

  if (status === 'PENDING_APPROVAL') {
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
        icon: <CloseOutlined />,
        variant: 'danger',
        danger: true,
        hidden: !a.can.approve,
        onClick: () => a.onReject(record),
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
  } else if (status === 'APPROVED') {
    actions.push({
      key: 'create-enquiry',
      label: 'Create Enquiry',
      icon: <FileSearchOutlined />,
      variant: 'accent',
      hidden: !a.can.createEnquiry,
      onClick: () => a.onCreateEnquiry(record),
    })
  }

  return actions
}

const getColumns = (): TableColumnsType<PurchaseRequisition> => [
  {
    title: 'P.R. No / Date',
    key: 'prNumber',
    width: 140,
    render: (_, record) => (
      <div>
        <div style={{ fontWeight: 600 }}>{record.requisitionNumber}</div>
        <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>
          {formatDateTime(record.requisitionDate)}
        </div>
      </div>
    ),
  },
  {
    title: 'Department',
    dataIndex: 'departmentName',
    key: 'departmentName',
    render: v => v ?? '—',
  },
  { title: 'Priority', dataIndex: 'priority', key: 'priority', width: 90 },
  {
    title: 'Item Code',
    key: 'itemCode',
    // NOTE: items array is populated once BE's PurchaseRequisitionRepository::findAll()
    // includes items in the with() clause. Until then, always empty on list page.
    render: (_, record) => {
      if (!record.items.length) return '—'
      return record.items[0]?.itemCode ?? '—'
    },
  },
  {
    title: 'Item Name',
    key: 'itemName',
    render: (_, record) => {
      if (!record.items.length) return '—'
      return record.items[0]?.itemName ?? record.items[0]?.itemId ?? '—'
    },
  },
  {
    title: 'Qty',
    key: 'qty',
    align: 'right' as const,
    width: 80,
    render: (_, record) => {
      if (!record.items.length) return '—'
      const totalQty = record.items.reduce((sum, item) => sum + item.requiredQty, 0)
      return totalQty > 0 ? totalQty : '—'
    },
  },
  {
    title: 'Status',
    key: 'status',
    render: (_, record) => {
      const status = requisitionDisplayStatus(record)
      return (
        <StatusBadge
          status={REQUISITION_STATUS_BADGE[status]}
          label={REQUISITION_STATUS_LABELS[status]}
        />
      )
    },
  },
]

export const PurchaseRequisitionList: FC = () => {
  const navigate = useNavigate()
  const { modal, message } = App.useApp()
  const { canWrite, canModify, canDelete, canApprove } = usePagePermission()
  // "Create Enquiry" writes into the enquiry module, so it answers to that
  // module's permission rather than this page's.
  const { canWrite: canWriteEnquiries } = useModulePermission('purchase-enquiries')
  const [drawerState, setDrawerState] = useState<{ mode: 'add' } | { mode: 'edit'; id: string }>()
  const [createEnquiryFromPrId, setCreateEnquiryFromPrId] = useState<string>()
  const filters = useProcurementFilters('requisition')
  // Requisition-number search, the status tabs (incl. "Enquiry Created", which
  // ERP-BE decides) and their counts all run on ERP-BE across every page.
  const search = useDebouncedValue(filters.search.trim(), 300)
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, paginationProps } = useServerPagination(
    100,
    `${search}|${dateRangeKey(dates)}|${filters.status ?? ''}`,
  )
  const {
    data: requisitions,
    meta,
    isLoading,
  } = usePurchaseRequisitions(
    page,
    pageSize,
    true,
    search || undefined,
    undefined,
    dates,
    filters.status ?? undefined,
  )
  const counts = usePurchaseRequisitionCounts(search || undefined, dates)
  const { mutateAsync: deleteRequisition } = useDeletePurchaseRequisition()
  const { mutateAsync: approve } = useApproveRequisition()
  const { mutateAsync: reject } = useRejectRequisition()
  const setFilter = useProcurementStore(s => s.setFilter)
  const pdf = usePdfDownload()

  const run = async (task: () => Promise<unknown>, success: string) => {
    try {
      await task()
      message.success(success)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const rowActions: RowActions = {
    pdf,
    onView: record => navigate(`/purchase/requisitions/${record.id}`),
    onEdit: record => setDrawerState({ mode: 'edit', id: record.id }),
    onDelete: record =>
      modal.confirm({
        title: `Delete ${record.requisitionNumber}?`,
        content: 'This action cannot be undone.',
        okText: 'Delete',
        okButtonProps: { danger: true },
        onOk: () => run(() => deleteRequisition(record.id), 'Purchase requisition deleted'),
      }),
    can: {
      modify: canModify,
      delete: canDelete,
      approve: canApprove,
      createEnquiry: canWriteEnquiries,
    },
    onApprove: record =>
      modal.confirm({
        title: `Approve ${record.requisitionNumber}?`,
        okText: 'Approve',
        onOk: () => run(() => approve(record.id), 'Requisition approved'),
      }),
    onReject: record => {
      let reason = ''
      modal.confirm({
        title: `Reject ${record.requisitionNumber}?`,
        content: (
          <Input.TextArea
            placeholder="Reason for rejection"
            rows={3}
            onChange={e => {
              reason = e.target.value
            }}
          />
        ),
        okText: 'Reject',
        okButtonProps: { danger: true },
        onOk: () => run(() => reject({ id: record.id, reason }), 'Requisition rejected'),
      })
    },
    // The list endpoint doesn't return items, so check pending qty before
    // opening the enquiry form rather than letting the backend reject it.
    // The row already carries the requisition's items and their pending qty —
    // the same data its "Enquiry Created" status is drawn from — so the check
    // reads the row rather than fetching the requisition again.
    onCreateEnquiry: record => {
      if (requisitionDisplayStatus(record) === 'ENQUIRY_CREATED') {
        message.info(`An enquiry has already been created for ${record.requisitionNumber}`)
        return
      }
      setCreateEnquiryFromPrId(record.id)
    },
  }

  const columns = getColumns()

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Purchase Requisitions"
        subtitle={`${requisitions.length} of ${meta?.total ?? requisitions.length} requisitions`}
        breadcrumbs={[{ label: 'Purchase', href: '/purchase' }, { label: 'Requisitions' }]}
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
        </Row>
        <Tabs
          activeKey={filters.status ?? 'ALL'}
          onChange={key => setFilter('requisition', 'status', key === 'ALL' ? null : key)}
          items={[
            { key: 'ALL', label: `All (${counts.all ?? 0})` },
            ...STATUS_TABS.map(status => ({
              key: status,
              label: `${REQUISITION_STATUS_LABELS[status]} (${counts[status.toLowerCase()] ?? 0})`,
            })),
          ]}
        />
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<PurchaseRequisition>
          columns={columns}
          dataSource={requisitions}
          rowKey="id"
          loading={isLoading}
          totalLabel="requisitions"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={record => getRequisitionActions(record, rowActions)}
          onRow={record => ({
            onClick: () => navigate(`/purchase/requisitions/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <PurchaseRequisitionFormDrawer
        open={!!drawerState}
        requisitionId={drawerState?.mode === 'edit' ? drawerState.id : undefined}
        onClose={() => setDrawerState(undefined)}
      />

      <PurchaseEnquiryFormDrawer
        open={!!createEnquiryFromPrId}
        fromRequisitionId={createEnquiryFromPrId}
        onClose={() => setCreateEnquiryFromPrId(undefined)}
      />
    </div>
  )
}
