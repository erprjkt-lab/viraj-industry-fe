import { EyeOutlined, SettingOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import type { RejectionJobCardGroup } from '@/types/production'
import { usePendingRejectionGroups } from '../hooks/useRejections'

export const ProductionEntryList: FC = () => {
  const navigate = useNavigate()
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  // ERP-BE groups by job card, so one card's totals never split across pages.
  const {
    data: rows,
    meta,
    isLoading,
  } = usePendingRejectionGroups(page, pageSize, search || undefined)
  const total = meta?.total ?? 0
  // Job card date, ordered qty, item and party all come with each rejection from ERP-BE.
  const openReview = (jobCardId: string) => navigate(`/production/entries/job-cards/${jobCardId}`)

  const columns: TableColumnsType<RejectionJobCardGroup> = [
    { title: 'Job Card #', dataIndex: 'jobCardNumber', key: 'jobCardNumber', width: 150 },
    {
      title: 'Job Card Date',
      key: 'jobCardDate',
      width: 130,
      render: (_, r) => r.jobCardDate ?? '—',
    },
    {
      title: 'Item',
      key: 'item',
      render: (_, r) => r.itemName ?? '—',
    },
    {
      title: 'Party',
      key: 'party',
      render: (_, r) => r.partyName ?? '—',
    },
    {
      title: 'Process',
      key: 'process',
      render: (_, r) => r.processNames.join(', '),
    },
    {
      title: 'Ordered Qty',
      key: 'orderedQty',
      width: 120,
      align: 'right',
      render: (_, r) => r.orderedQty ?? '—',
    },
    {
      title: 'Rejected Qty',
      dataIndex: 'rejectedQtyTotal',
      key: 'rejectedQtyTotal',
      width: 130,
      align: 'right',
    },
    {
      title: 'Pending Qty',
      dataIndex: 'pendingQtyTotal',
      key: 'pendingQtyTotal',
      width: 130,
      align: 'right',
    },
    {
      title: 'Action',
      key: 'action',
      width: 100,
      render: (_, r) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => openReview(r.jobCardId)}>
          Review
        </Button>
      ),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Production Entry"
        subtitle={`${total} job card${total === 1 ? '' : 's'} with pending rejections`}
        breadcrumbs={[{ label: 'Production' }, { label: 'Production Entry' }]}
        actions={
          <Tooltip title="Set up the Rework / Reject reasons reviewers choose from">
            <Button
              icon={<SettingOutlined />}
              onClick={() => navigate('/production/rejection-reasons')}
            >
              Rejection Reasons
            </Button>
          </Tooltip>
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              placeholder="Search by job card no., item or process..."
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
        <DataTable<RejectionJobCardGroup>
          columns={columns}
          dataSource={rows}
          rowKey="jobCardId"
          loading={isLoading}
          pagination={paginationProps(meta?.total)}
          totalLabel="job cards"
          fillHeight
          onRow={record => ({
            onClick: () => openReview(record.jobCardId),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>
    </div>
  )
}
