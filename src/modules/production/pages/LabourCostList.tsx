import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Row, Select, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import type { TableActionItem } from '@/components/ui'
import { usePagePermission } from '@/hooks/usePagePermission'
import { useServerPagination } from '@/hooks/useServerPagination'
import type { LabourCost } from '@/types/production'
import { formatDateTime } from '@/utils/date'
import { LabourCostDrawer } from '../components/LabourCostDrawer'
import { useDeleteLabourCost, useLabourCosts } from '../hooks/useCosting'

const number = (value: number, digits = 2) =>
  value.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })

const COLUMNS: TableColumnsType<LabourCost> = [
  { title: 'Month', key: 'month', render: (_, e) => `${e.month} ${e.year}` },
  {
    title: 'Total Casting (kg)',
    dataIndex: 'totalCasting',
    key: 'totalCasting',
    align: 'right',
    render: (v: number) => number(v),
  },
  {
    title: 'Total Salary (₹)',
    dataIndex: 'totalSalary',
    key: 'totalSalary',
    align: 'right',
    render: (v: number) => number(v),
  },
  {
    title: 'Cost Per Kg (₹)',
    dataIndex: 'costPerKg',
    key: 'costPerKg',
    align: 'right',
    render: (v?: number) => (v != null ? <strong>{number(v, 4)}</strong> : '—'),
  },
  { title: 'Entry Date', dataIndex: 'entryDate', key: 'entryDate', render: formatDateTime },
]

const thisYear = dayjs().year()
const YEARS = Array.from({ length: 6 }, (_, i) => thisYear + 1 - i)

export const LabourCostList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const [drawer, setDrawer] = useState<{ open: boolean; entry?: LabourCost }>({ open: false })
  const [year, setYear] = useState<number>()
  const { page, pageSize, paginationProps } = useServerPagination(20, String(year ?? ''))
  const { data, meta, isLoading } = useLabourCosts({ page, perPage: pageSize, year })
  const { mutateAsync: remove } = useDeleteLabourCost()

  const rowActions = (entry: LabourCost): TableActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !canModify,
      onClick: () => setDrawer({ open: true, entry }),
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
          title: `Delete labour cost for ${entry.month} ${entry.year}?`,
          okButtonProps: { danger: true },
          onOk: async () => {
            try {
              await remove(entry.id)
              message.success('Deleted')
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
        title="Labour Cost Per Kg"
        subtitle="Monthly total salary ÷ total casting weight"
        breadcrumbs={[{ label: 'Production' }, { label: 'Labour Cost Per Kg' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawer({ open: true })}
            >
              Add Month
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]}>
          <Col xs={12} sm={6} md={4}>
            <Select
              allowClear
              placeholder="All years"
              style={{ width: '100%' }}
              value={year}
              onChange={setYear}
              options={YEARS.map(y => ({ label: String(y), value: y }))}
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
        <DataTable<LabourCost>
          columns={COLUMNS}
          dataSource={data}
          rowKey="id"
          loading={isLoading}
          totalLabel="months"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={rowActions}
          locale={{
            emptyText: (
              <Typography.Text type="secondary">No labour cost entered yet.</Typography.Text>
            ),
          }}
        />
      </Card>

      <LabourCostDrawer
        open={drawer.open}
        entry={drawer.entry}
        onClose={() => setDrawer({ open: false })}
      />
    </div>
  )
}
