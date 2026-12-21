import { DeleteOutlined, EditOutlined, PlusOutlined, PrinterOutlined } from '@ant-design/icons'
import { App, Button, Card, Col, Input, Row, Select, Space, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC, Key } from 'react'
import { useState } from 'react'
import { furnaceHeatsPdfPath, furnaceLogPdfPath } from '@/api/furnaceLogs'
import { getErrorMessage } from '@/api/client'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import { PageHeader } from '@/components/ui/PageHeader'
import type { TableActionItem } from '@/components/ui'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagePermission } from '@/hooks/usePagePermission'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { usePdfDownload } from '@/hooks/usePdfDownload'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import type { FurnaceHeat, FurnaceHeatLine } from '@/types/production'
import { formatDateTime } from '@/utils/date'
import { FurnaceHeatDrawer } from '../components/FurnaceHeatDrawer'
import { timeGap, useDeleteFurnaceHeat, useFurnaceHeats } from '../hooks/useFurnaceLogs'

const dash = (value: unknown) => (value == null || value === '' ? '—' : String(value))

const reading = (title: string, key: keyof FurnaceHeat, width = 70) => ({
  title,
  dataIndex: key,
  key,
  width,
  align: 'right' as const,
  render: dash,
})

/** A heat poured into several items lists one per line, so Item, Heat Code and
 *  Mould Box line up across their columns. */
const perLine = (key: keyof FurnaceHeatLine) => (_: unknown, heat: FurnaceHeat) =>
  heat.lines?.length
    ? heat.lines.map((line, index) => <div key={index}>{dash(line[key])}</div>)
    : '—'

// Laid out like the paper Furnace Log Sheet, one table row per heat.
const COLUMNS: TableColumnsType<FurnaceHeat> = [
  { title: 'Date', dataIndex: 'logDate', key: 'logDate', width: 110, render: formatDateTime },
  { title: 'Furnace', dataIndex: 'furnaceName', key: 'furnaceName', width: 140, render: dash },
  { title: 'Sr.', dataIndex: 'srNo', key: 'srNo', width: 55, align: 'center' },
  { title: 'Item Name / No.', key: 'itemName', width: 180, render: perLine('itemName') },
  { title: 'Heat Code', key: 'heatCode', width: 110, render: perLine('heatCode') },
  {
    title: 'Melting Quantity, %',
    children: [
      reading('Scrap', 'meltingScrapPct'),
      reading('Foundry Return', 'meltingFoundryReturnPct', 90),
      reading('MS (kg)', 'meltingMsKg', 80),
      reading('C', 'meltingC'),
      reading('Si', 'meltingSi'),
      reading('Mn', 'meltingMn'),
    ],
  },
  reading('Furnace Temp °C', 'furnaceTemp', 100),
  {
    title: 'CE Meter',
    children: [
      reading('CE', 'ceMeter'),
      reading('C', 'ceC'),
      reading('Si', 'ceSi'),
      reading('H', 'ceH'),
    ],
  },
  { title: 'Mould Box Nos.', key: 'mould', width: 120, render: perLine('mouldBoxNos') },
  { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', width: 160, render: dash },
  { title: 'Loading', dataIndex: 'loadingTime', key: 'loading', width: 80, render: dash },
  { title: 'Heating', dataIndex: 'heatingTime', key: 'heating', width: 80, render: dash },
  { title: 'Pouring', dataIndex: 'pouringTime', key: 'pouring', width: 80, render: dash },
  {
    title: 'Time Taken',
    children: [
      {
        title: 'Loading → Heating',
        key: 'loadToHeat',
        width: 100,
        render: (_, h) => dash(timeGap(h.loadingTime, h.heatingTime)),
      },
      {
        title: 'Heating → Pouring',
        key: 'heatToPour',
        width: 100,
        render: (_, h) => dash(timeGap(h.heatingTime, h.pouringTime)),
      },
      {
        title: 'Loading → Pouring',
        key: 'loadToPour',
        width: 100,
        render: (_, h) => dash(timeGap(h.loadingTime, h.pouringTime)),
      },
    ],
  },
  { title: 'Supervisor', dataIndex: 'supervisorName', key: 'supervisor', width: 140, render: dash },
  { title: 'Grade', dataIndex: 'gradeName', key: 'grade', width: 100, render: dash },
]

export const FurnaceLogList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()
  const pdf = usePdfDownload()

  const [drawer, setDrawer] = useState<{ open: boolean; heat?: FurnaceHeat }>({ open: false })
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [furnaceId, setFurnaceId] = useState<string>()
  const [dates, setDates] = useState<DateRangeParams>({})
  const filterKey = `${search}|${furnaceId ?? ''}|${dateRangeKey(dates)}`
  const { page, pageSize, paginationProps } = useServerPagination(20, filterKey)

  // Heats ticked for the combined print. Kept across pages so a sheet can mix
  // heats from several pages, but dropped when the filters change: ticks the
  // user can no longer see shouldn't end up on paper.
  const [selectedHeatIds, setSelectedHeatIds] = useState<Key[]>([])
  const [selectionFilterKey, setSelectionFilterKey] = useState(filterKey)
  if (selectionFilterKey !== filterKey) {
    setSelectionFilterKey(filterKey)
    setSelectedHeatIds([])
  }
  const printSelected = {
    path: furnaceHeatsPdfPath,
    fileName: `furnace-log-heats-${dayjs().format('YYYY-MM-DD')}`,
    query: { ids: selectedHeatIds.join(',') },
    key: 'print-selected-heats',
  }

  const {
    data: heats,
    meta,
    isLoading,
  } = useFurnaceHeats({
    page,
    perPage: pageSize,
    search: search || undefined,
    furnaceId,
    ...dates,
  })
  const { data: furnaces, select: furnacesSelect } = usePagedLookup(useMachines)
  const { mutateAsync: deleteHeat } = useDeleteFurnaceHeat()

  const handleDelete = (heat: FurnaceHeat) => {
    modal.confirm({
      title: `Delete heat #${heat.srNo}${heat.heatCode ? ` (${heat.heatCode})` : ''}?`,
      content: 'It is removed from this furnace’s log for the day.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await deleteHeat(heat)
          message.success('Heat deleted')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })
  }

  const rowActions = (heat: FurnaceHeat): TableActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !canModify,
      onClick: () => setDrawer({ open: true, heat }),
    },
    pdf.item({
      path: furnaceLogPdfPath(heat.logId),
      fileName: `furnace-log-${heat.logDate}-${heat.furnaceName ?? heat.furnaceId}`,
      label: 'Print day sheet',
      key: `pdf-${heat.id}`,
    }),
    {
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !canDelete,
      onClick: () => handleDelete(heat),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Furnace Log Sheet"
        subtitle="Heat-wise melting, CE meter and timing readings for each furnace"
        breadcrumbs={[{ label: 'Production' }, { label: 'Furnace Log Sheet' }]}
        actions={
          <Space>
            <Button
              icon={<PrinterOutlined />}
              disabled={selectedHeatIds.length === 0}
              loading={pdf.isPrinting(printSelected)}
              onClick={() => pdf.print(printSelected)}
            >
              {selectedHeatIds.length > 0 ? `Print (${selectedHeatIds.length})` : 'Print'}
            </Button>
            {canWrite && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setDrawer({ open: true })}
              >
                Add Heat
              </Button>
            )}
          </Space>
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Input.Search
              allowClear
              placeholder="Search heat code"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              allowClear
              showSearch
              placeholder="All furnaces"
              style={{ width: '100%' }}
              value={furnaceId}
              onChange={setFurnaceId}
              {...furnacesSelect}
              options={furnaces.map(m => ({ label: `${m.code} — ${m.name}`, value: m.id }))}
              filterOption={(input, option) =>
                String(option?.label ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
            />
          </Col>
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
        <DataTable<FurnaceHeat>
          columns={COLUMNS}
          dataSource={heats}
          rowKey="id"
          loading={isLoading}
          bordered
          size="small"
          scroll={{ x: 'max-content' }}
          // ERP-BE pages by day sheet (date + furnace); each sheet expands to its heats.
          totalLabel="day sheets"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={rowActions}
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: selectedHeatIds,
            preserveSelectedRowKeys: true,
            onChange: setSelectedHeatIds,
          }}
          locale={{
            emptyText: <Typography.Text type="secondary">No heats logged yet.</Typography.Text>,
          }}
        />
      </Card>

      <FurnaceHeatDrawer
        open={drawer.open}
        heat={drawer.heat}
        onClose={() => setDrawer({ open: false })}
      />
    </div>
  )
}
