import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { App, Button, Card, Col, Row, Select, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { FC } from 'react'
import { useState } from 'react'
import { getErrorMessage } from '@/api/client'
import type { DateRangeParams } from '@/api/dateRange'
import { DataTable } from '@/components/ui/DataTable'
import { DateRangeFilter, dateRangeKey } from '@/components/ui/DateRangeFilter'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { StatusBadgeStatus } from '@/components/ui/StatusBadge'
import type { TableActionItem } from '@/components/ui'
import { usePagePermission } from '@/hooks/usePagePermission'
import { usePagedLookup } from '@/hooks/usePagedLookup'
import { useServerPagination } from '@/hooks/useServerPagination'
import { useMachines } from '@/modules/masters/hooks/useMachines'
import type { MaintenanceLog, MaintenanceLogStatus } from '@/types/maintenance'
import { formatDateTime } from '@/utils/date'
import { BreakdownDrawer } from '../components/BreakdownDrawer'
import { CompleteLogModal } from '../components/CompleteLogModal'
import { StartRepairModal } from '../components/StartRepairModal'
import { searchFilter } from '../components/searchFilter'
import {
  breakdownHours,
  LOG_STATUSES,
  useApproveMaintenanceLog,
  useDeleteMaintenanceLog,
  useMaintenanceLogs,
} from '../hooks/useMaintenance'

const STATUS: Record<MaintenanceLogStatus, { badge: StatusBadgeStatus; label: string }> = {
  open: { badge: 'open', label: 'Open' },
  in_progress: { badge: 'in_progress', label: 'In Progress' },
  completed: { badge: 'pending', label: 'Awaiting Verification' },
  approved: { badge: 'approved', label: 'Verified' },
}

const text = (value?: string) => value || '—'

// Laid out like the Breakdown Maintenance Report (F PD 02).
const COLUMNS: TableColumnsType<MaintenanceLog> = [
  {
    title: 'Date & Time of Breakdown',
    dataIndex: 'reportedAt',
    key: 'reportedAt',
    width: 150,
    render: formatDateTime,
  },
  { title: 'Machine', dataIndex: 'machineName', key: 'machine', width: 160, render: text },
  {
    title: 'Type',
    dataIndex: 'type',
    key: 'type',
    width: 110,
    render: (type: MaintenanceLog['type']) =>
      type === 'breakdown' ? <Tag color="red">Breakdown</Tag> : <Tag color="blue">Preventive</Tag>,
  },
  {
    title: 'Details of Breakdown',
    key: 'details',
    width: 260,
    render: (_, log) =>
      log.type === 'preventive'
        ? text([log.checklistItemText, log.description].filter(Boolean).join(' — '))
        : text(log.description),
  },
  {
    // Logs saved before ERP-BE recorded the count have none.
    title: 'Heats Since Last Maintenance',
    dataIndex: 'heatCount',
    key: 'heatCount',
    width: 130,
    align: 'right',
    render: (count?: number) => count ?? '—',
  },
  {
    title: 'Maintenance Done',
    children: [
      { title: 'By', dataIndex: 'performedByName', key: 'by', width: 140, render: text },
      {
        title: 'Time',
        dataIndex: 'completedAt',
        key: 'completedAt',
        width: 150,
        render: formatDateTime,
      },
    ],
  },
  {
    title: 'Verification Status',
    dataIndex: 'status',
    key: 'status',
    width: 170,
    render: (status: MaintenanceLogStatus) => (
      <StatusBadge status={STATUS[status].badge} label={STATUS[status].label} />
    ),
  },
  {
    title: 'Verified On',
    dataIndex: 'approvedAt',
    key: 'approvedAt',
    width: 150,
    render: formatDateTime,
  },
  {
    title: 'Total Breakdown Hours',
    key: 'hours',
    width: 110,
    align: 'right',
    render: (_, log) => breakdownHours(log)?.toFixed(2) ?? '—',
  },
  {
    title: 'Sign (Verified By)',
    dataIndex: 'approvedByName',
    key: 'sign',
    width: 140,
    render: text,
  },
  {
    title: 'Cost',
    dataIndex: 'cost',
    key: 'cost',
    width: 100,
    align: 'right',
    render: (cost?: number) => (cost != null ? cost.toFixed(2) : '—'),
  },
]

export const MaintenanceLogList: FC = () => {
  const { message, modal } = App.useApp()
  const { canWrite, canModify, canDelete, canApprove } = usePagePermission()

  const [drawer, setDrawer] = useState<{ open: boolean; log?: MaintenanceLog }>({ open: false })
  const [starting, setStarting] = useState<MaintenanceLog>()
  const [completing, setCompleting] = useState<MaintenanceLog>()
  const [machineId, setMachineId] = useState<string>()
  const [type, setType] = useState<number>()
  const [status, setStatus] = useState<number>()
  const [dates, setDates] = useState<DateRangeParams>({})
  const { page, pageSize, paginationProps } = useServerPagination(
    20,
    `${machineId ?? ''}|${type ?? ''}|${status ?? ''}|${dateRangeKey(dates)}`,
  )

  const {
    data: logs,
    meta,
    isLoading,
  } = useMaintenanceLogs({
    page,
    perPage: pageSize,
    machineId,
    type,
    status,
    ...dates,
  })
  const { data: machines, select: machinesSelect } = usePagedLookup(useMachines)
  const { mutateAsync: approve } = useApproveMaintenanceLog()
  const { mutateAsync: remove } = useDeleteMaintenanceLog()

  const run = async (action: Promise<unknown>, success: string) => {
    try {
      await action
      message.success(success)
    } catch (error) {
      message.error(getErrorMessage(error))
    }
  }

  const confirm = (title: string, onOk: () => Promise<void>, danger = false) =>
    modal.confirm({ title, onOk, okButtonProps: { danger } })

  const rowActions = (log: MaintenanceLog): TableActionItem[] => [
    {
      key: 'start',
      label: 'Start Repair',
      icon: <PlayCircleOutlined />,
      variant: 'primary',
      hidden: !canWrite || log.status !== 'open',
      onClick: () => setStarting(log),
    },
    {
      key: 'complete',
      label: 'Mark Done',
      icon: <CheckCircleOutlined />,
      variant: 'success',
      hidden: !canWrite || log.status !== 'in_progress',
      onClick: () => setCompleting(log),
    },
    {
      key: 'verify',
      label: 'Verify',
      icon: <SafetyCertificateOutlined />,
      variant: 'success',
      hidden: !canApprove || log.status !== 'completed',
      onClick: () =>
        confirm('Verify this maintenance as done?', () => run(approve(log.id), 'Verified')),
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: <EditOutlined />,
      variant: 'default',
      hidden: !canModify || log.type !== 'breakdown' || log.status === 'approved',
      onClick: () => setDrawer({ open: true, log }),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <DeleteOutlined />,
      variant: 'danger',
      danger: true,
      hidden: !canDelete,
      onClick: () =>
        confirm('Delete this maintenance log?', () => run(remove(log.id), 'Deleted'), true),
    },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PageHeader
        title="Maintenance Logs"
        subtitle="Breakdown Maintenance Report (F PD 02) and preventive maintenance done"
        breadcrumbs={[{ label: 'Maintenance' }, { label: 'Logs' }]}
        actions={
          canWrite ? (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setDrawer({ open: true })}
            >
              Report Breakdown
            </Button>
          ) : undefined
        }
      >
        <Row gutter={[12, 12]} align="middle">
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
          <Col xs={12} sm={6} md={4}>
            <Select
              allowClear
              placeholder="All types"
              style={{ width: '100%' }}
              value={type}
              onChange={setType}
              options={[
                { label: 'Breakdown', value: 2 },
                { label: 'Preventive', value: 1 },
              ]}
            />
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Select
              allowClear
              placeholder="All statuses"
              style={{ width: '100%' }}
              value={status}
              onChange={setStatus}
              options={LOG_STATUSES.map((s, index) => ({ label: STATUS[s].label, value: index }))}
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
        <DataTable<MaintenanceLog>
          columns={COLUMNS}
          dataSource={logs}
          rowKey="id"
          loading={isLoading}
          bordered
          size="small"
          scroll={{ x: 'max-content' }}
          totalLabel="logs"
          pagination={paginationProps(meta?.total)}
          fillHeight
          rowActions={rowActions}
          locale={{
            emptyText: (
              <Typography.Text type="secondary">No maintenance logged yet.</Typography.Text>
            ),
          }}
        />
      </Card>

      <BreakdownDrawer
        open={drawer.open}
        log={drawer.log}
        onClose={() => setDrawer({ open: false })}
      />
      <StartRepairModal log={starting} onClose={() => setStarting(undefined)} />
      <CompleteLogModal log={completing} onClose={() => setCompleting(undefined)} />
    </div>
  )
}
