import { EyeOutlined, SettingOutlined } from '@ant-design/icons'
import { Button, Card, Col, Input, Row, Space, Tooltip } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useServerPagination } from '@/hooks/useServerPagination'
import { PrintButton } from '@/components/ui/PrintButton'
import { RejectionReviewDrawer } from '../components/RejectionReviewDrawer'
import { usePendingRejectionsPage } from '../hooks/useRejections'
import type { Rejection } from '@/types/production'

export const RejectionReviewList: FC = () => {
  const navigate = useNavigate()
  const [selectedRejection, setSelectedRejection] = useState<Rejection>()
  // Searched (job card no., item, process) and paged on ERP-BE.
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const {
    data: rejections,
    meta,
    isLoading,
  } = usePendingRejectionsPage(page, pageSize, search || undefined)
  // Job card date, item and party come with each rejection from ERP-BE.

  const columns: TableColumnsType<Rejection> = [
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
      render: (_, r) => r.processName ?? '—',
    },
    {
      title: 'Rejected Qty',
      dataIndex: 'rejectedQty',
      key: 'rejectedQty',
      width: 120,
      align: 'right',
    },
    {
      title: 'Pending Qty',
      dataIndex: 'pendingQty',
      key: 'pendingQty',
      width: 120,
      align: 'right',
      render: v => v ?? '—',
    },
    {
      title: 'Action',
      key: 'action',
      width: 180,
      render: (_, r) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => setSelectedRejection(r)}>
            Review
          </Button>
          {/* The reject tag stays with the quarantined pieces until someone
              reviews them, so it prints before the review, not after. */}
          <PrintButton
            size="small"
            label="Tag"
            path={`/api/v1/tags/rejections/${r.id}/pdf`}
            fileName={`rejection-${r.id}`}
          />
        </Space>
      ),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Rejection Review"
        subtitle={`${meta?.total ?? 0} rejection${meta?.total === 1 ? '' : 's'}`}
        breadcrumbs={[{ label: 'Production' }, { label: 'Rejection Review' }]}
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
        <DataTable<Rejection>
          columns={columns}
          dataSource={rejections}
          rowKey="id"
          loading={isLoading}
          totalLabel="rejections"
          pagination={paginationProps(meta?.total)}
          fillHeight
          onRow={record => ({
            onClick: () => setSelectedRejection(record),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      <RejectionReviewDrawer
        // Prefer the live row so pending qty refreshes after a review is added.
        rejection={rejections.find(r => r.id === selectedRejection?.id) ?? selectedRejection}
        open={!!selectedRejection}
        onClose={() => setSelectedRejection(undefined)}
      />
    </div>
  )
}
