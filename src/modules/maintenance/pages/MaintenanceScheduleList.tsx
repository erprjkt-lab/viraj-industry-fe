import { CheckCircleOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { App, Badge, Button, Card, Col, Row, Segmented, Select, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import { DataTable } from '@/components/ui/DataTable'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { usePagePermission } from '@/hooks/usePagePermission'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import type { ChecklistItem, MaintenanceSchedule } from '@/types/maintenance'
import { formatDateTime } from '@/utils/date'
import { CompleteChecklistModal } from '../components/CompleteChecklistModal'
import { FREQUENCY_UNITS, ScheduleDrawer } from '../components/ScheduleDrawer'
import { searchFilter } from '../components/searchFilter'
import {
  useDeleteMaintenanceSchedule,
  useDueChecklistItems,
  useMaintenanceSchedules,
} from '../hooks/useMaintenance'

const unitLabel = (item: ChecklistItem) =>
  `${item.frequencyValue} ${FREQUENCY_UNITS.find(u => u.value === item.frequencyUnit)?.label ?? item.frequencyUnit}`

const DueDate: FC<{ item: ChecklistItem }> = ({ item }) => (
  <Typography.Text type={item.isDue ? 'danger' : undefined} strong={item.isDue}>
    {formatDateTime(item.nextDueAt)}
  </Typography.Text>
)

export const MaintenanceScheduleList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete } = usePagePermission()

  const [view, setView] = useState<'schedules' | 'due'>('schedules')
  const [drawer, setDrawer] = useState<{ open: boolean; schedule?: MaintenanceSchedule }>({
    open: false,
  })
  const [completing, setCompleting] = useState<ChecklistItem>()
  const [machineId, setMachineId] = useState<string>()
  const { page, pageSize, paginationProps } = useServerPagination(20, machineId ?? '')

  const {
    data: schedules,
    meta,
    isLoading,
  } = useMaintenanceSchedules({
    page,
    perPage: pageSize,
    machineId,
  })
  const { data: dueItems, isLoading: dueLoading } = useDueChecklistItems(machineId)
  const { data: machines, select: machinesSelect } = usePagedLookup(useMachines)
  const { mutateAsync: removeSchedule } = useDeleteMaintenanceSchedule()

  const markDone = (item: ChecklistItem): TableActionItem => ({
    key: 'done',
    label: 'Mark Done',
    icon: <CheckCircleOutlined />,
    variant: 'success',
    hidden: !canWrite,
    onClick: () => setCompleting(item),
  })

  const itemColumns = (withMachine: boolean): TableColumnsType<ChecklistItem> => [
    ...(withMachine
      ? [
          {
            title: 'Machine',
            dataIndex: 'machineName',
            key: 'machine',
            render: (v?: string) => v || '—',
          },
        ]
      : []),
    { title: 'Check Point', dataIndex: 'itemText', key: 'itemText' },
    { title: 'Every', key: 'every', width: 120, render: (_, item) => unitLabel(item) },
    {
      title: 'Last Done',
      dataIndex: 'lastDoneAt',
      key: 'lastDoneAt',
      width: 120,
      render: formatDateTime,
    },
    {
      title: 'Next Due',
      key: 'nextDueAt',
      width: 120,
      render: (_, item) => <DueDate item={item} />,
    },
  ]

  const handleDelete = (schedule: MaintenanceSchedule) =>
    modal.confirm({
      title: `Delete schedule "${schedule.title}"?`,
      content: 'Its checklist goes with it. Maintenance already logged is kept.',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await removeSchedule(schedule.id)
          message.success('Schedule deleted')
        } catch (error) {
          message.error(getErrorMessage(error))
        }
      },
    })

  const columns: TableColumnsType<MaintenanceSchedule> = [
    { title: 'Machine', dataIndex: 'machineName', key: 'machine', render: v => v || '—' },
    { title: 'Title', dataIndex: 'title', key: 'title' },
    { title: 'Assigned To', dataIndex: 'assigneeName', key: 'assignee', render: v => v || '—' },
    {
      title: 'Check Points',
      key: 'count',
      width: 110,
      align: 'right',
      render: (_, s) => s.items.length,
    },
    {
      title: 'Next Due',
      key: 'nextDue',
      width: 140,
      render: (_, s) => {
        const next = [...s.items].sort((a, b) => dayjs(a.nextDueAt).diff(dayjs(b.nextDueAt)))[0]
        return next ? <DueDate item={next} /> : '—'
      },
    },
    {
      title: 'Status',
      dataIndex: 'active',
      key: 'active',
      width: 100,
      render: (active: boolean) => <StatusBadge status={active ? 'active' : 'inactive'} />,
    },
  ]

  const scheduleActions = (schedule: MaintenanceSchedule): TableActionItem[] => [
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'primary',
      hidden: !canModify,
      onClick: () => setDrawer({ open: true, schedule }),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !canDelete,
      onClick: () => handleDelete(schedule),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Maintenance Schedules"
        subtitle="Preventive maintenance check points per machine, and what is due now"
        breadcrumbs={[{ label: 'Maintenance' }, { label: 'Schedules' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawer({ open: true })}
            >
              New Schedule
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
          <Col>
            <Segmented
              value={view}
              onChange={value => setView(value as typeof view)}
              options={[
                { label: 'Schedules', value: 'schedules' },
                {
                  label: (
                    <span>
                      Due Now <Badge count={dueItems.length} size="small" />
                    </span>
                  ),
                  value: 'due',
                },
              ]}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              allowClear
              showSearch
              placeholder="All machines"
              style={{ width: '100%' }}
              value={machineId}
              onChange={setMachineId}
              {...machinesSelect}
              options={machines.map(m => ({ label: `${m.code} — ${m.name}`, value: m.id }))}
              filterOption={searchFilter}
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
        {view === 'schedules' ? (
          <DataTable<MaintenanceSchedule>
            columns={columns}
            dataSource={schedules}
            rowKey="id"
            loading={isLoading}
            totalLabel="schedules"
            pagination={paginationProps(meta?.total)}
            fillHeight
            rowActions={scheduleActions}
            expandable={{
              rowExpandable: s => s.items.length > 0,
              expandedRowRender: s => (
                <DataTable<ChecklistItem>
                  columns={itemColumns(false)}
                  dataSource={s.items}
                  rowKey="id"
                  pagination={false}
                  size="small"
                  rowActions={item => [markDone({ ...item, machineName: s.machineName })]}
                />
              ),
            }}
            locale={{
              emptyText: (
                <Typography.Text type="secondary">No maintenance schedules yet.</Typography.Text>
              ),
            }}
          />
        ) : (
          <DataTable<ChecklistItem>
            columns={itemColumns(true)}
            dataSource={dueItems}
            rowKey="id"
            loading={dueLoading}
            totalLabel="check points due"
            pagination={false}
            fillHeight
            rowActions={item => [markDone(item)]}
            locale={{
              emptyText: <Typography.Text type="secondary">Nothing is due. 🎉</Typography.Text>,
            }}
          />
        )}
      </Card>

      <ScheduleDrawer
        open={drawer.open}
        schedule={drawer.schedule}
        onClose={() => setDrawer({ open: false })}
      />
      <CompleteChecklistModal item={completing} onClose={() => setCompleting(undefined)} />
    </div>
  )
}
