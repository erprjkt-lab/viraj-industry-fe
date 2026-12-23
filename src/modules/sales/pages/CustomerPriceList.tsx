import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Row, Select, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import type { DateRangeParams } from '@/api/dateRange'
import type { TableActionItem } from '@/components/ui'
import { DataTable } from '@/components/ui/DataTable'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePagePermission } from '@/hooks/usePagePermission'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useCustomers } from '@/modules/masters/hooks/useCustomers'
import { useProcurementItems } from '@/modules/procurement/hooks/useProcurementItems'
import type { CustomerItemPrice, CustomerPriceStatus } from '@/types/sales'
import { formatDateTime } from '@/utils/date'
import { CustomerPriceFormDrawer } from '../components/CustomerPriceFormDrawer'
import { useCustomerItemPrices, useDeleteCustomerItemPrice } from '../hooks/useCustomerItemPrices'

const STATUS: Record<CustomerPriceStatus, { label: string; color: string }> = {
  upcoming: { label: 'Upcoming', color: 'blue' },
  current: { label: 'Current', color: 'green' },
  old: { label: 'Old', color: 'default' },
}

const COLUMNS: TableColumnsType<CustomerItemPrice> = [
  {
    title: 'Item',
    key: 'item',
    render: (_, p) => [p.itemCode, p.itemName].filter(Boolean).join(' — ') || '—',
  },
  { title: 'Customer', dataIndex: 'partyName', key: 'partyName', render: v => v || '—' },
  {
    title: 'Rate',
    dataIndex: 'rate',
    key: 'rate',
    align: 'right',
    render: (rate: number, p) => (
      <Typography.Text strong={p.status === 'current'}>
        ₹{rate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
      </Typography.Text>
    ),
  },
  { title: 'Effective From', dataIndex: 'effectiveFrom', key: 'from', render: formatDateTime },
  { title: 'Effective To', dataIndex: 'effectiveTo', key: 'to', render: formatDateTime },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    render: (status: CustomerPriceStatus) => (
      <Tag color={STATUS[status].color}>{STATUS[status].label}</Tag>
    ),
  },
  { title: 'Remark', dataIndex: 'remark', key: 'remark', render: v => v || '—' },
]

/** Every price each customer has had for each item. A record only: sales
 *  documents do not take their rate from here. */
export const CustomerPriceList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const [drawer, setDrawer] = useState<{ open: boolean; price?: CustomerItemPrice }>({
    open: false,
  })
  const [itemId, setItemId] = useState<string>()
  const [partyId, setPartyId] = useState<string>()
  const [dates, setDates] = useState<DateRangeParams>({})

  const { data: items, select: itemsSelect } = useProcurementItems(false)
  const { data: customers, select: customersSelect } = usePagedLookup(useCustomers)
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${itemId}|${partyId}|${dateRangeKey(dates)}`,
  )
  const { data, meta, isLoading } = useCustomerItemPrices({
    page,
    perPage: pageSize,
    itemId,
    partyId,
    ...dates,
  })
  const { mutateAsync: remove } = useDeleteCustomerItemPrice()

  const rowActions = (price: CustomerItemPrice): TableActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !canModify || !price.isLatest,
      onClick: () => setDrawer({ open: true, price }),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !canDelete || !price.isLatest,
      onClick: () =>
        modal.confirm({
          title: `Delete the ₹${price.rate} price?`,
          content: `${price.itemName ?? 'Item'} for ${price.partyName ?? 'customer'}, from ${formatDateTime(price.effectiveFrom)}. The price before it, if any, takes over again.`,
          okText: 'Delete',
          okButtonProps: { danger: true },
          onOk: async () => {
            try {
              await remove(price.id)
              message.success('Price deleted')
            } catch (error) {
              message.error(getErrorMessage(error))
            }
          },
        }),
    },
  ]

  const filtered = itemId || partyId || dates.fromDate || dates.toDate

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Customer Price List"
        subtitle="Current and previous prices for each customer and item"
        breadcrumbs={[{ label: 'Sales' }, { label: 'Customer Price List' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawer({ open: true })}
            >
              Add Price
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <Select
              allowClear
              showSearch
              aria-label="Filter by item"
              placeholder="All items"
              style={{ width: '100%' }}
              value={itemId}
              onChange={setItemId}
              optionFilterProp="label"
              {...itemsSelect}
              options={items.map(i => ({ label: `${i.code} — ${i.name}`, value: i.id }))}
            />
          </Col>
          <Col xs={24} sm={12} md={7}>
            <Select
              allowClear
              showSearch
              aria-label="Filter by customer"
              placeholder="All customers"
              style={{ width: '100%' }}
              value={partyId}
              onChange={setPartyId}
              optionFilterProp="label"
              {...customersSelect}
              options={customers.map(c => ({ label: c.name, value: c.id }))}
            />
          </Col>
          <Col xs={24} sm={12} md={7}>
            <DateRangeFilter value={dates} onChange={setDates} />
          </Col>
          {filtered && (
            <Col>
              <Button
                type="link"
                onClick={() => {
                  setItemId(undefined)
                  setPartyId(undefined)
                  setDates({})
                }}
              >
                Clear filters
              </Button>
            </Col>
          )}
        </Row>
      </PageHeader>

      <Card
        style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
        styles={{
          body: { flex: 1, minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <DataTable<CustomerItemPrice>
          columns={COLUMNS}
          dataSource={data}
          rowKey="id"
          loading={isLoading}
          totalLabel="prices"
          pagination={paginationProps(meta?.total)}
          scroll={{ x: 'max-content' }}
          fillHeight
          rowActions={rowActions}
          locale={{
            emptyText: <Typography.Text type="secondary">No prices found.</Typography.Text>,
          }}
        />
      </Card>

      <CustomerPriceFormDrawer
        open={drawer.open}
        price={drawer.price}
        onClose={() => setDrawer({ open: false })}
      />
    </div>
  )
}
