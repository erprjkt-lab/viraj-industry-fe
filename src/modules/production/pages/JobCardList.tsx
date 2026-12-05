import { PlusOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row, Segmented, Space, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { PrintButton } from '@/components/ui/PrintButton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { JobCard, JobCardStatus } from '@/types/production'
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
  const { canWrite } = usePagePermission()
  const [statusFilter, setStatusFilter] = useState<JobCardStatus | typeof ALL_STATUSES>(
    ALL_STATUSES,
  )
  const [search, setSearch] = useState('')

  // Status, search (job card no. / item name) and paging all run on ERP-BE, so
  // every job card is reachable — not just the first batch.
  const term = useDebouncedValue(search.trim(), 300)
  const status = statusFilter !== ALL_STATUSES ? JOB_CARD_STATUS_CODE[statusFilter] : undefined
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${status}|${term}|${dateRangeKey(dates)}`,
  )
  const {
    data: jobCards,
    meta,
    isLoading,
  } = useJobCardPage(
    { status, search: term || undefined, from_date: dates.fromDate, to_date: dates.toDate },
    page,
    pageSize,
  )

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Work Orders (Job Cards)"
        subtitle={`${meta?.total ?? jobCards.length} job cards`}
        breadcrumbs={[{ label: 'Production' }, { label: 'Work Order (Jobcard)' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/production/work-orders/new')}
            >
              Add Job Card
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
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
              {(statusFilter !== ALL_STATUSES || search) && (
                <Button
                  type="link"
                  onClick={() => {
                    setStatusFilter(ALL_STATUSES)
                    setSearch('')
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
          dataSource={jobCards}
          rowKey="id"
          loading={isLoading}
          totalLabel="job cards"
          pagination={paginationProps(meta?.total)}
          fillHeight
        />
      </Card>
    </div>
  )
}
