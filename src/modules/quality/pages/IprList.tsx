import { EyeOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { DataTable } from '@/components/ui/DataTable'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useJobCardPage } from '@/modules/production/hooks/useJobCards'
import type { JobCard } from '@/types/production'
import { JobCardInspectionDrawer } from '../components/JobCardInspectionDrawer'

const getColumns = (onOpen: (record: JobCard) => void): TableColumnsType<JobCard> => [
  { title: 'Job Card No', dataIndex: 'jobCardNumber', key: 'jobCardNumber', width: 130 },
  { title: 'Item', dataIndex: 'itemName', key: 'itemName' },
  { title: 'Party', dataIndex: 'partyName', key: 'partyName', render: name => name || '—' },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 120,
    render: status => <StatusBadge status={status} />,
  },
  {
    title: 'Action',
    key: 'action',
    width: 140,
    render: (_, record) => (
      <Button size="small" icon={<EyeOutlined />} onClick={() => onOpen(record)}>
        Manage IPR
      </Button>
    ),
  },
]

export const IprList: FC = () => {
  const [search, setSearch] = useState('')
  const [activeJobCard, setActiveJobCard] = useState<JobCard>()
  // Search (job card no. / item name) and paging run on ERP-BE, so every job
  // card is reachable — not just the first batch.
  const term = useDebouncedValue(search.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(20, term)
  const {
    data: jobCards,
    meta,
    isLoading,
  } = useJobCardPage({ search: term || undefined }, page, pageSize)

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="In-Process Inspection Reports (IPR)"
        subtitle={`${meta?.total ?? jobCards.length} job cards`}
        breadcrumbs={[{ label: 'Quality' }, { label: 'IPR' }]}
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by job card no. or item..."
              value={search}
              onChange={e => setSearch(e.target.value)}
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
        <DataTable<JobCard>
          columns={getColumns(record => setActiveJobCard(record))}
          dataSource={jobCards}
          rowKey="id"
          loading={isLoading}
          totalLabel="job cards"
          pagination={paginationProps(meta?.total)}
          fillHeight
        />
      </Card>

      <JobCardInspectionDrawer
        open={!!activeJobCard}
        jobCardId={activeJobCard?.id}
        jobCardNumber={activeJobCard?.jobCardNumber}
        itemId={activeJobCard?.itemId}
        routes={activeJobCard?.routes.map(r => ({
          processId: r.processId,
          processName: r.processName,
        }))}
        reportType="IPR"
        onClose={() => setActiveJobCard(undefined)}
      />
    </div>
  )
}
