import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Segmented, Select, Space, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/api/client'
import { exportJobCards } from '@/api/jobCards'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useSearchLookup } from '@/hooks/useSearchLookup'
import { useCustomers } from '@/modules/masters/hooks/useCustomers'
import { useFinishedGoods } from '@/modules/masters/hooks/useFinishedGoods'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui/TableActionBar'
import type { JobCard, JobCardStatus } from '@/types/production'
import { EditJobCardQtyModal } from '../components/EditJobCardQtyModal'
import { isJobCardDeletable, useConfirmDeleteJobCard } from '../hooks/useConfirmDeleteJobCard'
import { JOB_CARD_STATUS_CODE, useJobCardPage } from '../hooks/useJobCards'
import { formatDateTime } from '@/utils/date'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'

const ALL_STATUSES = 'all' as const

const STATUS_OPTIONS: { label: string; value: JobCardStatus | typeof ALL_STATUSES }[] = [
  { label: 'All', value: ALL_STATUSES },
  { label: 'Draft', value: 'draft' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'On Hold', value: 'on_hold' },
  { label: 'Completed', value: 'completed' },
  { label: 'Closed', value: 'closed' },
]

const ROUTE_LABEL: Record<JobCard['manufacturingRoute'], string> = {
  standard: 'Standard',
  rework: 'Rework',
  sample: 'Sample',
}

const getColumns = (onOpen: (record: JobCard) => void): TableColumnsType<JobCard> => [
  {
    title: 'Job Card No',
    dataIndex: 'jobCardNumber',
    key: 'jobCardNumber',
    width: 130,
    render: (_, record) => (
      <Button type="link" style={{ padding: 0 }} onClick={() => onOpen(record)}>
        {record.jobCardNumber}
      </Button>
    ),
  },
  {
    title: 'Date',
    dataIndex: 'jobCardDate',
    key: 'jobCardDate',
    width: 110,
    render: formatDateTime,
  },
  {
    title: 'Item',
    key: 'item',
    render: (_, record) => (
      <div>
        <div style={{ fontWeight: 500 }}>{record.itemName}</div>
        {record.itemRevision && (
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>Rev {record.itemRevision}</div>
        )}
      </div>
    ),
  },
  { title: 'Party', dataIndex: 'partyName', key: 'partyName', render: name => name || '—' },
  {
    title: 'Sales Order',
    dataIndex: 'salesOrderNumber',
    key: 'salesOrderNumber',
    width: 130,
    render: number => number || '—',
  },
  { title: 'Ordered Qty', dataIndex: 'orderedQty', key: 'orderedQty', width: 110 },
  {
    title: 'Target Date',
    dataIndex: 'targetDate',
    key: 'targetDate',
    width: 110,
    render: formatDateTime,
  },
  {
    title: 'Route',
    dataIndex: 'manufacturingRoute',
    key: 'manufacturingRoute',
    width: 100,
    render: route => <Tag>{ROUTE_LABEL[route as JobCard['manufacturingRoute']]}</Tag>,
  },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 120,
    render: status => <StatusBadge status={status} />,
  },
  {
    title: 'Print',
    key: 'print',
    width: 160,
    render: (_, record) => (
      <Space size="small">
        <PrintButton
          size="small"
          label="Route"
          path={`/api/v1/job-cards/${record.id}/route-pdf`}
          fileName={`${record.jobCardNumber}-route`}
        />
        <PrintButton
          size="small"
          label="Tag"
          path={`/api/v1/tags/job-cards/${record.id}/travel-pdf`}
          fileName={`travel-${record.jobCardNumber}`}
        />
      </Space>
    ),
  },
]

export const JobCardList: FC = () => {
  const navigate = useNavigate()
  const { canWrite, canDelete } = usePagePermission()
  const [statusFilter, setStatusFilter] = useState<JobCardStatus | typeof ALL_STATUSES>(
    ALL_STATUSES,
  )
  const [search, setSearch] = useState('')
  const [itemId, setItemId] = useState<string>()
  const [partyId, setPartyId] = useState<string>()
  const [editingQty, setEditingQty] = useState<JobCard>()

  // Same pickers as the job card form: finished goods searched on ERP-BE, and
  // customers paged with "Load more".
  const itemLookup = useSearchLookup()
  const {
    data: finishedGoods = [],
    meta: finishedGoodsMeta,
    isFetching: fetchingFinishedGoods,
  } = useFinishedGoods(1, itemLookup.perPage, false, true, itemLookup.search)
  const { data: customers, select: customersSelect } = usePagedLookup(useCustomers)
  const itemOptions = finishedGoods.map(item => ({
    label: `${item.code} · ${item.name}`,
    value: item.id,
  }))

  // Status, search (job card no. / item name) and paging all run on ERP-BE, so
  // every job card is reachable — not just the first batch.
  const term = useDebouncedValue(search.trim(), 300)
  const status = statusFilter !== ALL_STATUSES ? JOB_CARD_STATUS_CODE[statusFilter] : undefined
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, setPage, paginationProps } = useServerPagination(
    20,
    `${status}|${term}|${itemId}|${partyId}|${dateRangeKey(dates)}`,
  )
  const filters = {
    status,
    search: term || undefined,
    item_id: itemId ? Number(itemId) : undefined,
    party_id: partyId ? Number(partyId) : undefined,
    from_date: dates.fromDate,
    to_date: dates.toDate,
  }
  const { data: jobCards, meta, isLoading } = useJobCardPage(filters, page, pageSize)

  // Deleting the last row of the last page would leave an empty page behind.
  const confirmDelete = useConfirmDeleteJobCard(() => {
    if (jobCards.length === 1 && page > 1) setPage(page - 1)
  })

  // Exports what the list is filtered to right now, every page of it.
  const { message } = App.useApp()
  const [exporting, setExporting] = useState<'excel' | 'pdf'>()
  const handleExport = async (format: 'excel' | 'pdf') => {
    setExporting(format)
    try {
      await exportJobCards(format, filters)
    } catch (error) {
      message.error(getErrorMessage(error, 'Export failed.'))
    } finally {
      setExporting(undefined)
    }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Work Orders (Job Cards)"
        subtitle={`${meta?.total ?? jobCards.length} job cards`}
        breadcrumbs={[{ label: 'Production' }, { label: 'Work Order (Jobcard)' }]}
        actions={
          <Space>
            <Button
              icon={<FileExcelOutlined />}
              loading={exporting === 'excel'}
              disabled={!!exporting}
              onClick={() => handleExport('excel')}
            >
              Export Excel
            </Button>
            <Button
              icon={<FilePdfOutlined />}
              loading={exporting === 'pdf'}
              disabled={!!exporting}
              onClick={() => handleExport('pdf')}
            >
              Export PDF
            </Button>
            {canWrite && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate('/production/work-orders/new')}
              >
                Add Job Card
              </Button>
            )}
          </Space>
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Select
              allowClear
              showSearch
              placeholder="All items"
              style={{ width: '100%' }}
              value={itemId}
              onChange={setItemId}
              filterOption={false}
              {...itemLookup.select(itemOptions, finishedGoodsMeta?.total, fetchingFinishedGoods)}
              options={itemOptions}
            />
          </Col>
          <Col xs={24} sm={12} md={9}>
            <Select
              allowClear
              showSearch
              placeholder="All customers / parties"
              style={{ width: '100%' }}
              value={partyId}
              onChange={setPartyId}
              filterOption={false}
              {...customersSelect}
              options={(customers ?? []).map(c => ({ label: c.name, value: c.id }))}
            />
          </Col>
          <Col xs={24} md={8}>
            <Input.Search
              placeholder="Search by job card no. or item..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} md={16}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Segmented
                value={statusFilter}
                onChange={value => setStatusFilter(value as JobCardStatus | typeof ALL_STATUSES)}
                options={STATUS_OPTIONS}
              />
              {(statusFilter !== ALL_STATUSES || search || itemId || partyId) && (
                <Button
                  type="link"
                  onClick={() => {
                    setStatusFilter(ALL_STATUSES)
                    setSearch('')
                    setItemId(undefined)
                    setPartyId(undefined)
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<JobCard>
          columns={getColumns(record => navigate(`/production/work-orders/${record.id}`))}
          rowActions={(record): TableActionItem[] => [
            {
              key: 'view',
              label: 'View',
              icon: <EyeOutlined />,
              onClick: () => navigate(`/production/work-orders/${record.id}`),
            },
            {
              key: 'edit-qty',
              label: 'Edit Qty / Sales Order',
              icon: <EditOutlined />,
              variant: 'primary',
              // Same rule as ERP-BE: a completed/closed card's qty is final.
              hidden: !canWrite || record.status === 'completed' || record.status === 'closed',
              onClick: () => setEditingQty(record),
            },
            {
              key: 'delete',
              label: 'Delete',
              icon: <DeleteOutlined />,
              variant: 'danger',
              danger: true,
              hidden: !canDelete || !isJobCardDeletable(record),
              onClick: () => confirmDelete(record),
            },
          ]}
          dataSource={jobCards}
          rowKey="id"
          loading={isLoading}
          totalLabel="job cards"
          pagination={paginationProps(meta?.total)}
          fillHeight
        />
      </Card>

      {editingQty && (
        <EditJobCardQtyModal
          open
          onClose={() => setEditingQty(undefined)}
          jobCard={editingQty}
          currentQty={editingQty.orderedQty}
        />
      )}
    </div>
  )
}
