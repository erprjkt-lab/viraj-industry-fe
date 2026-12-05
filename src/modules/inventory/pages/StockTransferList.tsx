import { ArrowRightOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Row, Space, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import type { TableActionItem } from '@/components/ui'
import type { StockTransfer, StockTransferItem } from '@/types/inventory'
import { StockTransferFormDrawer } from '../components/StockTransferFormDrawer'
import { useDeleteStockTransfer, useStockTransfers } from '../hooks/useStockTransfers'
import { formatDateTime } from '@/utils/date'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import type { DateRangeParams } from '@/api/dateRange'

const ITEM_COLUMNS: TableColumnsType<StockTransferItem> = [
  {
    title: 'Item',
    key: 'item',
    render: (_, row) => [row.itemCode, row.itemName].filter(Boolean).join(' — ') || '—',
  },
  { title: 'Batch No', dataIndex: 'batchNo', key: 'batchNo', render: v => v || '—' },
  { title: 'Heat No', dataIndex: 'heatNo', key: 'heatNo', render: v => v || '—' },
  { title: 'Qty', dataIndex: 'qty', key: 'qty', align: 'right', width: 110 },
  { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', render: v => v || '—' },
]

const getStockTransferActions = (
  record: StockTransfer,
  onDelete: (record: StockTransfer) => void,
  canDelete: boolean,
): TableActionItem[] => [
  {
    key: 'delete',
    label: 'Delete & reverse transfer',
    icon: <DeleteOutlined />,
    variant: 'danger',
    danger: true,
    hidden: !canDelete,
    onClick: () => onDelete(record),
  },
]

export const StockTransferList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canDelete } = usePagePermission()
  const [drawerOpen, setDrawerOpen] = useState(false)
  // Paged on ERP-BE, so every entry is reachable, not just the newest 100.
  // Date window, filtered on ERP-BE across every page.
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, paginationProps } = useServerPagination(20, dateRangeKey(dates))
  const {
    data: transfers,
    meta,
    isLoading,
  } = useStockTransfers({ page, perPage: pageSize, ...dates })
  const { mutateAsync: deleteTransfer } = useDeleteStockTransfer()

  const handleDelete = (record: StockTransfer) => {
    modal.confirm({
      title: `Delete ${record.transferNumber}?`,
      content:
        'This moves the stock back to the source location. It is refused if the transferred stock has already been consumed at the destination.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteTransfer(record.id)
          message.success('Stock transfer deleted and stock reversed')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const columns: TableColumnsType<StockTransfer> = [
    { title: 'Transfer #', dataIndex: 'transferNumber', key: 'transferNumber', width: 160 },
    {
      title: 'Date',
      dataIndex: 'transferDate',
      key: 'transferDate',
      width: 120,
      render: formatDateTime,
    },
    {
      title: 'Movement',
      key: 'movement',
      render: (_, record) => (
        <Space size={6}>
          <span>{record.fromLocationName ?? record.fromLocationId}</span>
          <ArrowRightOutlined style={{ color: 'rgba(0,0,0,0.35)' }} />
          <span>{record.toLocationName ?? record.toLocationId}</span>
        </Space>
      ),
    },
    {
      title: 'Items',
      key: 'items',
      render: (_, record) => {
        const names = record.items.map(i => i.itemName ?? i.itemCode ?? '—')
        if (names.length === 0) return '—'
        const preview = names.slice(0, 2).join(', ')
        const extra = names.length > 2 ? ` +${names.length - 2} more` : ''
        return (
          <Tooltip title={names.join(', ')} placement="topLeft">
            <span>
              {preview}
              {extra}
            </span>
          </Tooltip>
        )
      },
    },
    {
      title: 'Total Qty',
      key: 'totalQty',
      width: 110,
      align: 'right',
      render: (_, record) => record.items.reduce((sum, item) => sum + item.qty, 0),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Stock Transfer"
        subtitle={`${transfers.length} transfers — move stock between your own store locations`}
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Stock Transfer' }]}
        actions={
          canWrite ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawerOpen(true)}>
              New Transfer
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
          </Col>
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<StockTransfer>
          columns={columns}
          dataSource={transfers}
          rowKey="id"
          loading={isLoading}
          totalLabel="transfers"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={record => getStockTransferActions(record, handleDelete, canDelete)}
          expandable={{
            expandedRowRender: record => (
              <DataTable<StockTransferItem>
                columns={ITEM_COLUMNS}
                dataSource={record.items}
                rowKey="id"
                pagination={false}
                size="small"
              />
            ),
            rowExpandable: record => record.items.length > 0,
          }}
          locale={{
            emptyText: <Typography.Text type="secondary">No stock transfers yet.</Typography.Text>,
          }}
        />
      </Card>

      <StockTransferFormDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  )
}
