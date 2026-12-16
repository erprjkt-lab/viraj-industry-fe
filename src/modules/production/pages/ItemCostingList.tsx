import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import type { TableActionItem } from '@/components/ui'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import type { ItemCosting, ItemCostingRow } from '@/types/production'
import { formatDateTime } from '@/utils/date'
import { ItemCostingDrawer } from '../components/ItemCostingDrawer'
import { FORMULAS, useDeleteItemCosting, useItemCostings } from '../hooks/useCosting'

const money = (value: number, digits = 2) => value.toFixed(digits)

const ROW_COLUMNS: TableColumnsType<ItemCostingRow> = [
  { title: 'Name', dataIndex: 'materialName', key: 'name' },
  {
    title: 'Formula',
    key: 'formula',
    render: (_, row) => (
      <Tooltip title={FORMULAS[row.formulaType].formula}>{FORMULAS[row.formulaType].label}</Tooltip>
    ),
  },
  {
    title: 'Rate',
    dataIndex: 'rate',
    key: 'rate',
    align: 'right',
    render: (v: number) => money(v, 3),
  },
  {
    title: 'Rate 2',
    key: 'rate2',
    align: 'right',
    render: (_, row) => (FORMULAS[row.formulaType].rate2 ? money(row.rate2, 3) : '—'),
  },
  {
    title: 'Batch',
    key: 'batch',
    align: 'right',
    render: (_, row) => (FORMULAS[row.formulaType].usesBatch ? money(row.batch, 3) : '—'),
  },
  {
    title: 'Use Material',
    key: 'use',
    align: 'right',
    render: (_, row) => (FORMULAS[row.formulaType].usesBatch ? money(row.useMaterial, 3) : '—'),
  },
  {
    title: 'Costing (₹/kg)',
    dataIndex: 'costing',
    key: 'costing',
    align: 'right',
    render: (v: number) => money(v, 4),
  },
]

const COLUMNS: TableColumnsType<ItemCosting> = [
  {
    title: 'Item',
    key: 'item',
    render: (_, c) => [c.itemCode, c.itemName].filter(Boolean).join(' — ') || '—',
  },
  {
    title: 'Batch (kg)',
    dataIndex: 'batch',
    key: 'batch',
    align: 'right',
    render: (v: number) => money(v, 3),
  },
  {
    title: 'Total Cost (₹/kg)',
    dataIndex: 'totalCost',
    key: 'totalCost',
    align: 'right',
    render: (v: number) => money(v),
  },
  {
    title: 'Casting Price (₹/kg)',
    dataIndex: 'castingPrice',
    key: 'price',
    align: 'right',
    render: (v: number) => money(v),
  },
  {
    title: 'Difference (Cost − Price)',
    dataIndex: 'difference',
    key: 'difference',
    align: 'right',
    render: (v: number) => (
      <Typography.Text type={v > 0 ? 'danger' : 'success'} strong>
        {money(v)}
      </Typography.Text>
    ),
  },
  { title: 'Updated', dataIndex: 'updatedAt', key: 'updatedAt', render: formatDateTime },
]

export const ItemCostingList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const [drawer, setDrawer] = useState<{ open: boolean; costing?: ItemCosting }>({ open: false })
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const { page, pageSize, paginationProps } = useServerPagination(20, search)
  const { data, meta, isLoading } = useItemCostings({
    page,
    perPage: pageSize,
    search: search || undefined,
  })
  const { mutateAsync: remove } = useDeleteItemCosting()

  const rowActions = (costing: ItemCosting): TableActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !canModify,
      onClick: () => setDrawer({ open: true, costing }),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !canDelete,
      onClick: () =>
        modal.confirm({
          title: `Delete costing for ${costing.itemName ?? 'this item'}?`,
          okButtonProps: { danger: true },
          onOk: async () => {
            try {
              await remove(costing.id)
              message.success('Costing deleted')
            } catch (error) {
              message.error(getErrorMessage(error))
            }
          },
        }),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Item Costing"
        subtitle="Per-kg cost breakdown of a casting against its selling price"
        breadcrumbs={[{ label: 'Production' }, { label: 'Item Costing' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawer({ open: true })}
            >
              New Costing
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} md={7}>
            <Input.Search
              allowClear
              placeholder="Search item name or code"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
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
        <DataTable<ItemCosting>
          columns={COLUMNS}
          dataSource={data}
          rowKey="id"
          loading={isLoading}
          totalLabel="costings"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={rowActions}
          expandable={{
            rowExpandable: c => c.rows.length > 0,
            expandedRowRender: c => (
              <DataTable<ItemCostingRow>
                columns={ROW_COLUMNS}
                dataSource={c.rows}
                rowKey="id"
                pagination={false}
                size="small"
              />
            ),
          }}
          locale={{
            emptyText: <Typography.Text type="secondary">No item costing yet.</Typography.Text>,
          }}
        />
      </Card>

      <ItemCostingDrawer
        open={drawer.open}
        costing={drawer.costing}
        onClose={() => setDrawer({ open: false })}
      />
    </div>
  )
}
