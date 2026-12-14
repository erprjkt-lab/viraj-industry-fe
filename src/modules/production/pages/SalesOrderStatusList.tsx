import { Button, Card, Col, Input, Row, Segmented, Select } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useSearchLookup } from '@/hooks/useSearchLookup'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useCustomers } from '@/modules/masters/hooks/useCustomers'
import { useFinishedGoods } from '@/modules/masters/hooks/useFinishedGoods'
import { ORDER_STATUS_BADGE, ORDER_STATUS_LABELS } from '@/modules/sales/constants'
import { useSalesOrderProductionStatus } from '@/modules/sales/hooks/useSalesOrders'
import type { SalesOrderProductionRow, SalesOrderStatus } from '@/types/sales'
import { formatDateTime } from '@/utils/date'

const ALL = 'all' as const

const STATUS_OPTIONS: { label: string; value: SalesOrderStatus | typeof ALL }[] = [
  { label: 'All', value: ALL },
  ...(Object.keys(ORDER_STATUS_LABELS) as SalesOrderStatus[]).map(status => ({
    label: ORDER_STATUS_LABELS[status],
    value: status,
  })),
]

const qtyColumn = (
  title: string,
  dataIndex: keyof SalesOrderProductionRow,
  highlight?: string,
) => ({
  title,
  dataIndex,
  key: dataIndex,
  width: 110,
  align: 'right' as const,
  render: (value: number) =>
    highlight && value > 0 ? <strong style={{ color: highlight }}>{value}</strong> : value,
})

const COLUMNS: TableColumnsType<SalesOrderProductionRow> = [
  { title: 'Order No', dataIndex: 'orderNumber', key: 'orderNumber', width: 140 },
  { title: 'Date', dataIndex: 'orderDate', key: 'orderDate', width: 110, render: formatDateTime },
  { title: 'Party', dataIndex: 'partyName', key: 'partyName', render: v => v || '—' },
  {
    title: 'Item',
    key: 'item',
    render: (_, r) => (r.itemCode ? `${r.itemCode} — ${r.itemName}` : (r.itemName ?? '—')),
  },
  qtyColumn('Ordered', 'qty'),
  qtyColumn('On Job Cards', 'jobCardQty'),
  qtyColumn('Produced', 'producedQty'),
  qtyColumn('Pending', 'pendingQty', '#cf1322'),
  {
    title: 'Order Status',
    dataIndex: 'status',
    key: 'status',
    width: 120,
    render: (status: SalesOrderStatus) => (
      <StatusBadge status={ORDER_STATUS_BADGE[status]} label={ORDER_STATUS_LABELS[status]} />
    ),
  },
]

/** Read-only: each sales order line against the job cards created for it. */
export const SalesOrderStatusList: FC = () => {
  const [statusFilter, setStatusFilter] = useState<SalesOrderStatus | typeof ALL>(ALL)
  const [search, setSearch] = useState('')
  const [itemId, setItemId] = useState<string>()
  const [partyId, setPartyId] = useState<string>()
  const [dates, setDates] = useState<DateRangeParams>({})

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

  const term = useDebouncedValue(search.trim(), 300)
  const status = statusFilter !== ALL ? statusFilter : undefined
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${status}|${term}|${itemId}|${partyId}|${dateRangeKey(dates)}`,
  )
  const { data, meta, isLoading } = useSalesOrderProductionStatus({
    page,
    perPage: pageSize,
    status,
    search: term || undefined,
    itemId,
    partyId,
    ...dates,
  })

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Sales Order Status"
        subtitle={`${meta?.total ?? data.length} order lines`}
        breadcrumbs={[{ label: 'Production' }, { label: 'Sales Order Status' }]}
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
              placeholder="Search by order no. or party..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} md={16}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Segmented
                value={statusFilter}
                onChange={value => setStatusFilter(value as SalesOrderStatus | typeof ALL)}
                options={STATUS_OPTIONS}
              />
              {(statusFilter !== ALL || search || itemId || partyId) && (
                <Button
                  type="link"
                  onClick={() => {
                    setStatusFilter(ALL)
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
        <DataTable<SalesOrderProductionRow>
          columns={COLUMNS}
          dataSource={data}
          rowKey="id"
          loading={isLoading}
          totalLabel="order lines"
          pagination={paginationProps(meta?.total)}
          scroll={{ x: 'max-content' }}
          fillHeight
        />
      </Card>
    </div>
  )
}
