import { EyeOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import { ITEM_TYPE_RAW_MATERIAL } from '@/modules/procurement/constants'
import { useGrnItems } from '@/modules/procurement/hooks/usePurchaseGrns'
import type { GrnItemRow } from '@/types/procurement'
import { IncomingInspectionDrawer } from '../components/IncomingInspectionDrawer'

const getColumns = (onOpen: (record: GrnItemRow) => void): TableColumnsType<GrnItemRow> => [
  { title: 'GRN No', dataIndex: 'grnNo', key: 'grnNo', width: 130 },
  {
    title: 'Item',
    key: 'item',
    render: (_, r) => r.itemName ?? r.itemId,
  },
  { title: 'Received Qty', dataIndex: 'receivedQty', key: 'receivedQty', width: 120 },
  {
    title: 'IIR Status',
    key: 'iirStatus',
    width: 170,
    // ERP-BE flags this per GRN line, so the whole page costs one request.
    render: (_, r) =>
      r.hasApprovedInspectionReport ? (
        <Tag color="green">Approved IIR on file</Tag>
      ) : (
        <Tag color="orange">IIR Required</Tag>
      ),
  },
  {
    title: 'Action',
    key: 'action',
    width: 140,
    render: (_, r) => (
      <Button size="small" icon={<EyeOutlined />} onClick={() => onOpen(r)}>
        Manage IIR
      </Button>
    ),
  },
]

export const IirList: FC = () => {
  const [searchInput, setSearchInput] = useState('')
  const [dates, setDates] = useState<DateRangeParams>({})
  const [activeLine, setActiveLine] = useState<GrnItemRow>()
  // Raw-material GRN lines, searched (GRN no., item, batch) and paged on ERP-BE.
  const search = useDebouncedValue(searchInput.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${search}|${dateRangeKey(dates)}`,
  )
  const { data, meta, isLoading } = useGrnItems({
    page,
    perPage: pageSize,
    itemType: ITEM_TYPE_RAW_MATERIAL,
    search: search || undefined,
    ...dates,
  })

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Incoming Inspection Reports (IIR)"
        subtitle={`${meta?.total ?? 0} raw material GRN lines`}
        breadcrumbs={[{ label: 'Quality' }, { label: 'IIR' }]}
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by GRN no., item or batch..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              allowClear
            />
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<GrnItemRow>
          columns={getColumns(record => setActiveLine(record))}
          dataSource={data}
          rowKey="id"
          loading={isLoading}
          pagination={paginationProps(meta?.total)}
          totalLabel="raw material lines"
          fillHeight
          locale={{ emptyText: 'No raw material GRN lines found.' }}
        />
      </Card>

      <IncomingInspectionDrawer
        open={!!activeLine}
        grnItemId={activeLine?.id}
        itemId={activeLine?.itemId}
        itemName={activeLine?.itemName ?? activeLine?.itemId}
        grnNo={activeLine?.grnNo}
        onClose={() => setActiveLine(undefined)}
      />
    </div>
  )
}
